"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import styles from "../styles/AdminDashboard.module.css";

interface AdminDashboardProps {
  token: string;
  adminEmail?: string;
  onLogout: () => void;
}

interface KPI {
  total_solicitudes: number;
  solicitudes_activas: number;
  solicitudes_entregadas: number;
  total_equipos: number;
  en_prestamo: number;
  disponibles: number;
  en_mantenimiento: number;
}

interface Solicitud {
  id: number;
  folio: string;
  applicant_email: string;
  kam_name: string;
  commercial_management: string;
  client_name: string;
  estado: string;
  request_date: string;
  delivery_date: string;
  created_at: string;
}

interface ActaBaseItem {
  quantity: number;
  description: string;
}

interface ActaTemplate {
  title: string;
  subtitle: string;
  terms_text: string;
  footer_text: string;
  base_items: ActaBaseItem[];
  logo_base64: string;
}

export default function AdminDashboard({ token, adminEmail, onLogout }: AdminDashboardProps) {
  const [kpis, setKpis] = useState<KPI | null>(null);
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("TODOS");
  const [sendingReminderId, setSendingReminderId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Estado del editor de Formato del Acta PDF
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateData, setTemplateData] = useState<ActaTemplate>({
    title: "ACTA DE PRÉSTAMO",
    subtitle: "Solicitud de equipamiento Meta Quest",
    terms_text: "",
    footer_text: "",
    base_items: [],
    logo_base64: "",
  });
  const [baseItemsText, setBaseItemsText] = useState("");

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resKpis, resSols] = await Promise.all([
        fetch(`${apiUrl}/api/v1/admin/kpis`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${apiUrl}/api/v1/admin/solicitudes`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (!resKpis.ok || !resSols.ok) {
        if (resKpis.status === 401 || resSols.status === 401) {
          onLogout();
          return;
        }
        throw new Error("Error al cargar datos del servidor.");
      }

      const dataKpis = await resKpis.json();
      const dataSols = await resSols.json();

      setKpis(dataKpis);
      setSolicitudes(dataSols);
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message || "Error de conexión con el backend.");
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, onLogout]);

  useEffect(() => {
    let ignore = false;
    async function loadInitial() {
      setError(null);
      try {
        const [resKpis, resSols] = await Promise.all([
          fetch(`${apiUrl}/api/v1/admin/kpis`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${apiUrl}/api/v1/admin/solicitudes`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (!resKpis.ok || !resSols.ok) {
          if (resKpis.status === 401 || resSols.status === 401) {
            onLogout();
            return;
          }
          throw new Error("Error al cargar datos del servidor.");
        }

        const dataKpis = await resKpis.json();
        const dataSols = await resSols.json();

        if (!ignore) {
          setKpis(dataKpis);
          setSolicitudes(dataSols);
        }
      } catch (err: unknown) {
        if (!ignore) {
          const e = err as Error;
          setError(e.message || "Error de conexión con el backend.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    loadInitial();
    return () => {
      ignore = true;
    };
  }, [apiUrl, token, onLogout]);

  const handleUpdateStatus = async (id: number, newStatus: string) => {
    try {
      const res = await fetch(`${apiUrl}/api/v1/admin/solicitudes/${id}/estado`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ estado: newStatus }),
      });
      if (res.ok) {
        fetchData();
      } else {
        alert("No se pudo actualizar el estado de la reserva.");
      }
    } catch {
      alert("Error de conexión al actualizar.");
    }
  };

  const handleDownloadActa = async (id: number, folio: string, clientName: string) => {
    try {
      const res = await fetch(`${apiUrl}/api/v1/admin/solicitudes/${id}/acta`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Error al generar PDF");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Acta_${folio}_${clientName.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert("Error al descargar el Acta PDF.");
    }
  };

  const handleSendReminder = async (sol: Solicitud) => {
    setSendingReminderId(sol.id);
    setActionFeedback(null);
    try {
      const res = await fetch(`${apiUrl}/api/v1/admin/solicitudes/${sol.id}/recordatorio`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "No se pudo enviar el recordatorio.");
      }
      setActionFeedback(
        `✅ Recordatorio de entrega (${sol.delivery_date}) enviado a ${sol.applicant_email} (${sol.folio}).`
      );
    } catch (err: unknown) {
      const e = err as Error;
      alert(e.message || "Error al enviar recordatorio.");
    } finally {
      setSendingReminderId(null);
    }
  };

  const handleDeleteSolicitud = async (sol: Solicitud) => {
    const confirmed = window.confirm(
      `¿Seguro que deseas eliminar el agendamiento ${sol.folio} (${sol.client_name}) del historial?`
    );
    if (!confirmed) return;

    setDeletingId(sol.id);
    setActionFeedback(null);
    try {
      const res = await fetch(`${apiUrl}/api/v1/admin/solicitudes/${sol.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "No se pudo eliminar el agendamiento.");
      }
      setActionFeedback(`🗑️ ${data.message || `Agendamiento ${sol.folio} eliminado.`}`);
      fetchData();
    } catch (err: unknown) {
      const e = err as Error;
      alert(e.message || "Error al eliminar el agendamiento.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenTemplateModal = async () => {
    setShowTemplateModal(true);
    setTemplateLoading(true);
    try {
      const res = await fetch(`${apiUrl}/api/v1/admin/acta-template`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("No se pudo cargar la plantilla del Acta.");
      const data: ActaTemplate = await res.json();
      setTemplateData(data);
      setBaseItemsText(
        (data.base_items || []).map((it) => `${it.quantity} | ${it.description}`).join("\n")
      );
    } catch (err: unknown) {
      const e = err as Error;
      alert(e.message || "Error al cargar el formato del Acta.");
    } finally {
      setTemplateLoading(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      alert("El logo no debe superar 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setTemplateData((prev) => ({ ...prev, logo_base64: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTemplate(true);
    try {
      const parsedItems: ActaBaseItem[] = baseItemsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const parts = line.split("|");
          if (parts.length >= 2) {
            const qty = Math.max(1, parseInt(parts[0].trim(), 10) || 1);
            const desc = parts.slice(1).join("|").trim();
            return { quantity: qty, description: desc };
          }
          return { quantity: 1, description: line };
        });

      const res = await fetch(`${apiUrl}/api/v1/admin/acta-template`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...templateData,
          base_items: parsedItems,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "No se pudo guardar el formato del Acta.");
      }
      setActionFeedback("✅ Formato del Acta PDF y logo guardados para los próximos agendamientos.");
      setShowTemplateModal(false);
    } catch (err: unknown) {
      const e = err as Error;
      alert(e.message || "Error al guardar formato del Acta.");
    } finally {
      setSavingTemplate(false);
    }
  };

  // Filtered requests
  const filteredSolicitudes = useMemo(() => {
    return solicitudes.filter((sol) => {
      const matchesSearch =
        sol.folio.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sol.kam_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sol.client_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sol.applicant_email.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === "TODOS" || sol.estado === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [solicitudes, searchQuery, statusFilter]);

  if (loading) {
    return (
      <div className={styles.loadingState}>
        <div className={styles.spinner} />
        <p>Cargando panel de administración...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorState}>
        <p>⚠️ {error}</p>
        <button className={styles.navPortalBtn} onClick={fetchData}>
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerInfo}>
          <div className={styles.badge}>
            <span>● Consola Central de Control TI</span>
          </div>
          <h1 className={styles.title}>Panel de Administración Meta Quest</h1>
          <p className={styles.subtitle}>
            Gestión de inventario de Realidad Virtual, validación de préstamos comerciales y emisión de actas oficiales.
          </p>
        </div>

        <div className={styles.headerActions}>
          {adminEmail && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "6px 14px",
                background: "rgba(56, 189, 248, 0.08)",
                border: "1px solid rgba(56, 189, 248, 0.2)",
                borderRadius: "9999px",
                fontSize: "12px",
                color: "var(--text-secondary)",
              }}
            >
              <span style={{ color: "var(--accent-cyan)", fontSize: "10px" }}>●</span>
              <span>{adminEmail}</span>
            </div>
          )}
          <button
            type="button"
            className={styles.navPortalBtn}
            onClick={handleOpenTemplateModal}
          >
            <span>📄</span>
            <span>Formato Acta PDF</span>
          </button>
          <Link href="/" className={styles.navPortalBtn}>
            <span>←</span>
            <span>Portal de Reservas</span>
          </Link>
          <button className={styles.logoutBtn} onClick={onLogout}>
            Cerrar Sesión
          </button>
        </div>
      </header>

      {/* Feedback banner */}
      {actionFeedback && (
        <div
          style={{
            marginBottom: "16px",
            padding: "12px 16px",
            borderRadius: "10px",
            background: "rgba(16, 185, 129, 0.12)",
            border: "1px solid rgba(16, 185, 129, 0.35)",
            color: "#6ee7b7",
            fontSize: "13px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "#6ee7b7",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* KPI Cards */}
      {kpis && (
        <div className={styles.kpiGrid}>
          <div className={styles.kpiCard}>
            <div className={styles.kpiHeader}>
              <span className={styles.kpiLabel}>Total Solicitudes</span>
              <span className={styles.kpiIcon}>📋</span>
            </div>
            <div className={styles.kpiValue}>{kpis.total_solicitudes ?? 0}</div>
            <div className={styles.kpiSubtext}>Registradas en base de datos</div>
          </div>

          <div className={styles.kpiCard}>
            <div className={styles.kpiHeader}>
              <span className={styles.kpiLabel}>En Préstamo (Activas)</span>
              <span className={styles.kpiIcon}>🥽</span>
            </div>
            <div className={styles.kpiValue} style={{ color: "var(--accent-cyan)" }}>
              {kpis.solicitudes_activas ?? 0}
            </div>
            <div className={styles.kpiSubtext}>Equipos con clientes</div>
          </div>

          <div className={styles.kpiCard}>
            <div className={styles.kpiHeader}>
              <span className={styles.kpiLabel}>Equipos Disponibles</span>
              <span className={styles.kpiIcon}>🟢</span>
            </div>
            <div className={styles.kpiValue} style={{ color: "#34d399" }}>
              {kpis.disponibles ?? 0}
            </div>
            <div className={styles.kpiSubtext}>Listos para despacho inmediato</div>
          </div>

          <div className={styles.kpiCard}>
            <div className={styles.kpiHeader}>
              <span className={styles.kpiLabel}>Inventario Total</span>
              <span className={styles.kpiIcon}>📦</span>
            </div>
            <div className={styles.kpiValue}>{kpis.total_equipos ?? 0}</div>
            <div className={styles.kpiSubtext}>Visores, mandos y accesorios</div>
          </div>
        </div>
      )}

      {/* Table Content Card */}
      <div className={styles.contentCard}>
        <div className={styles.contentToolbar}>
          <h2 className={styles.contentTitle}>
            <span>Historial y Control de Solicitudes</span>
            <span className={styles.tableCount}>
              {filteredSolicitudes.length}{" "}
              {filteredSolicitudes.length === 1 ? "registro" : "registros"}
            </span>
          </h2>

          <div className={styles.searchFilterWrapper}>
            <input
              type="text"
              placeholder="Buscar por Folio, KAM o Cliente..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={styles.searchInput}
              style={{ minWidth: "150px" }}
            >
              <option value="TODOS">Todos los estados</option>
              <option value="En préstamo">En préstamo</option>
              <option value="Entregado">Entregado</option>
              <option value="Vencido">Vencido</option>
            </select>
          </div>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Folio</th>
                <th>KAM Responsable</th>
                <th>Cliente Destinatario</th>
                <th>División Comercial</th>
                <th>Fecha Devolución</th>
                <th>Estado</th>
                <th style={{ textAlign: "center" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredSolicitudes.map((sol) => (
                <tr key={sol.id}>
                  <td>
                    <span className={styles.folioBadge}>{sol.folio}</span>
                  </td>
                  <td>
                    <div className={styles.kamText}>{sol.kam_name}</div>
                    <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {sol.applicant_email}
                    </div>
                  </td>
                  <td>
                    <div className={styles.clientText}>{sol.client_name}</div>
                  </td>
                  <td>
                    <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                      {sol.commercial_management}
                    </span>
                  </td>
                  <td>
                    <span className={styles.dateBadge}>
                      📅 {sol.delivery_date}
                    </span>
                  </td>
                  <td>
                    <select
                      value={sol.estado}
                      onChange={(e) => handleUpdateStatus(sol.id, e.target.value)}
                      className={`${styles.statusSelect} ${
                        sol.estado === "En préstamo"
                          ? styles.en_prestamo
                          : sol.estado === "Entregado"
                          ? styles.entregado
                          : styles.vencido
                      }`}
                    >
                      <option value="En préstamo">En préstamo</option>
                      <option value="Entregado">Entregado</option>
                      <option value="Vencido">Vencido</option>
                    </select>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <div style={{ display: "inline-flex", gap: "6px", alignItems: "center", flexWrap: "nowrap" }}>
                      <button
                        type="button"
                        className={styles.actaBtn}
                        onClick={() => handleDownloadActa(sol.id, sol.folio, sol.client_name)}
                        title="Descargar Acta de Préstamo oficial en PDF"
                      >
                        <span>📥</span>
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        className={styles.actaBtn}
                        disabled={sendingReminderId === sol.id}
                        onClick={() => handleSendReminder(sol)}
                        title="Enviar recordatorio de fecha de entrega al usuario (1 día antes / manual)"
                        style={{
                          borderColor: "rgba(251, 191, 36, 0.4)",
                          color: "#fbbf24",
                        }}
                      >
                        <span>🔔</span>
                        <span>
                          {sendingReminderId === sol.id ? "..." : "Recordatorio"}
                        </span>
                      </button>
                      <button
                        type="button"
                        className={styles.deleteBtn}
                        disabled={deletingId === sol.id}
                        onClick={() => handleDeleteSolicitud(sol)}
                        title="Eliminar agendamiento del historial"
                      >
                        <span>🗑️</span>
                        <span>{deletingId === sol.id ? "..." : "Eliminar"}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredSolicitudes.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className={styles.emptyState}>
                      <div className={styles.emptyIcon}>🥽</div>
                      <p>No se encontraron solicitudes con los criterios indicados.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Editor de Formato del Acta PDF */}
      {showTemplateModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(2, 6, 23, 0.8)",
            backdropFilter: "blur(6px)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "680px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#0f172a",
              border: "1px solid rgba(56, 189, 248, 0.25)",
              borderRadius: "16px",
              padding: "24px",
              color: "#f8fafc",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "18px",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "18px" }}>
                📄 Configurar Formato del Acta PDF y Logo
              </h3>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  fontSize: "18px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            {templateLoading ? (
              <p style={{ color: "#94a3b8" }}>Cargando configuración del Acta...</p>
            ) : (
              <form onSubmit={handleSaveTemplate} style={{ display: "grid", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", color: "#94a3b8", marginBottom: "6px" }}>
                    Logo Real (PNG / JPG — opcional, reemplaza espacio superior izquierdo)
                  </label>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleLogoUpload}
                      style={{ fontSize: "13px" }}
                    />
                    {templateData.logo_base64 && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={templateData.logo_base64}
                          alt="Vista previa logo"
                          style={{
                            maxHeight: "42px",
                            background: "#fff",
                            padding: "4px 8px",
                            borderRadius: "6px",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setTemplateData((p) => ({ ...p, logo_base64: "" }))}
                          style={{
                            background: "rgba(239, 68, 68, 0.15)",
                            border: "1px solid rgba(239, 68, 68, 0.4)",
                            color: "#fca5a5",
                            borderRadius: "6px",
                            padding: "4px 10px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          Quitar Logo
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
                      Título del Documento
                    </label>
                    <input
                      type="text"
                      value={templateData.title}
                      onChange={(e) => setTemplateData((p) => ({ ...p, title: e.target.value }))}
                      className={styles.searchInput}
                      style={{ width: "100%" }}
                      required
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
                      Subtítulo
                    </label>
                    <input
                      type="text"
                      value={templateData.subtitle}
                      onChange={(e) => setTemplateData((p) => ({ ...p, subtitle: e.target.value }))}
                      className={styles.searchInput}
                      style={{ width: "100%" }}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
                    Detalle de Elementos Base (formato: Cantidad | Descripción, uno por línea)
                  </label>
                  <textarea
                    rows={6}
                    value={baseItemsText}
                    onChange={(e) => setBaseItemsText(e.target.value)}
                    className={styles.searchInput}
                    style={{ width: "100%", fontFamily: "monospace", fontSize: "12px" }}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
                    Términos y Condiciones
                  </label>
                  <textarea
                    rows={3}
                    value={templateData.terms_text}
                    onChange={(e) => setTemplateData((p) => ({ ...p, terms_text: e.target.value }))}
                    className={styles.searchInput}
                    style={{ width: "100%" }}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
                    Pie de Página
                  </label>
                  <input
                    type="text"
                    value={templateData.footer_text}
                    onChange={(e) => setTemplateData((p) => ({ ...p, footer_text: e.target.value }))}
                    className={styles.searchInput}
                    style={{ width: "100%" }}
                    required
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                  <button
                    type="button"
                    className={styles.logoutBtn}
                    onClick={() => setShowTemplateModal(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className={styles.navPortalBtn}
                    disabled={savingTemplate}
                  >
                    {savingTemplate ? "Guardando..." : "Guardar Formato del Acta"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
