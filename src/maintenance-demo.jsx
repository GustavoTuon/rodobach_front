import ExpenseRepayment,{RepaymentDetails} from './expense-repayment.jsx';
import ExpenseWithoutVehicle from './expense-without-vehicle.jsx';
import {matchesExpenseVehicle} from './expense-vehicle.js';
import ExpenseFilters,{matchesExpenseSearch,matchesExpenseFlag} from './expense-filters.jsx';
import {useExpenseDuplicateWarning} from "./expense-duplicate-warning.jsx";
import {supplierLabel} from "./expense-supplier-origin.js";
import ExpensePosting from './expense-posting.jsx';
import ExpenseAmountCorrection from './expense-amount-correction.jsx';
import ExpenseDetailStatus from './expense-detail-status.jsx';
import ExpenseTirePicker from './expense-tire-picker.jsx';
import ExpenseDetailFacts from './expense-detail-facts.jsx';
import ReimbursementReview from './reimbursement-review.jsx';
import ExpenseReimbursementChoice from "./expense-reimbursement-choice.jsx";
import ExpenseReimbursement from './expense-reimbursement.jsx';
import {reimbursementOf,reimbursementDisplay,reimbursementLabels,matchesReimbursement} from './expense-report.js';
import ExpensePaymentDetails from "./expense-payment-details.jsx";
import SupplierSelect from "./expense-supplier-select.jsx";
import ExpenseWhatsappSummary from "./expense-whatsapp-summary.jsx";
import React, { useEffect, useRef, useState } from "react";
import "./maintenance-demo.css";
import ExpenseHistory, { ExpenseSummary, isExpenseChecked } from "./expense-history.jsx";
import ExpenseSubtype, {expenseTitle} from "./expense-subtype.jsx";
import DriverExpenseWizard, {prepareReceipt} from "./driver-expense-wizard.jsx";
import ExpensePhotoAssist from "./expense-photo-assist.jsx";
import PaymentMethodPicker from './payment-method-picker.jsx';

import ExpenseDocumentFields, {documentTypes} from "./expense-document-fields.jsx";
import ExpenseUnloading, {cteLabel,documentItinerary} from "./expense-unloading.jsx";
import {readExpenseDraft,clearExpenseDraft,useExpenseDraft} from "./expense-draft.js";

const money = (value) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const expenseDay = (r) =>
  r.expenseDate ||
  new Date(r.date).toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });
const controlLabel = (value) => value == null ? "Não informado" : value ? "Sim" : "Não";
const displayDay = (value) =>
  value ? value.split("-").reverse().join("/") : "—";
const normalize = (value) =>
  value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 7);
function Icon({ name, size = 20 }) {
  const paths = {
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    truck: (
      <>
        <path d="M3 6h11v11H3zM14 10h4l3 4v3h-7" />
        <circle cx="7" cy="18" r="2" />
        <circle cx="18" cy="18" r="2" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    check: <path d="m5 12 4 4L19 6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    list: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4V2h6v2M9 10h6M9 15h6" />
      </>
    ),
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    tool: (
      <path d="M14 6a5 5 0 0 0-6 6l-5 5a2 2 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-3 3-4-4 3-3Z" />
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.tool}
    </svg>
  );
}

import ChangePassword from "./change-password.jsx";

export default function MaintenanceDemo({
  embedded = false,
} = {}) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [authError, setAuthError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const expired = () => {
      setUser(null);
      setChecking(false);
      setAuthError("");
    };
    window.addEventListener("rodobach:unauthorized", expired);
    setChecking(true);
    setAuthError("");
    if (!window.RB_AUTH?.getToken()) setChecking(false);
    else
      window.RB_AUTH.me()
        .then(({ user: current }) => {
          if (active) setUser(current);
        })
        .catch((error) => {
          if (active) {
            setUser(null);
            if (window.RB_AUTH.getToken()) setAuthError(error.message);
          }
        })
        .finally(() => {
          if (active) setChecking(false);
        });
    return () => {
      active = false;
      window.removeEventListener("rodobach:unauthorized", expired);
    };
  }, [attempt]);
  if (checking)
    return (
      <div className="mp-app mp-access" role="status">
        Verificando sua sessão…
      </div>
    );
  if (authError)
    return (
      <div className="mp-app mp-access">
        <p role="alert">{authError}</p>
        <button onClick={() => setAttempt((n) => n + 1)}>
          Tentar novamente
        </button>
      </div>
    );
  if (!user) {
    const Login = window.LoginScreen;
    return Login ? (
      <Login onLogin={() => setAttempt((n) => n + 1)} />
    ) : (
      <div className="mp-app mp-access">Entre no sistema para continuar.</div>
    );
  }
  if (user.mustChangePassword) return <ChangePassword onComplete={({user})=>setUser(user)} onLogout={()=>{window.RB_AUTH.logout();setUser(null);}} />;
  const allowed = key => user.admin || user.permissions?.[key] === true;
  const staffAction = key => user.expenseProfile !== "motorista" && allowed(key);
  const canRegister = allowed("manutencao-plantao");
  const canReview = staffAction("conferencia-manutencao");
  const canPay = staffAction("pagamento-despesas");
  const canPost = staffAction("lancamento-despesas");
  const canReimburse = staffAction("reembolso-despesas");
  if (!canRegister && !canReview && !canPay && !canPost && !canReimburse) return (
    <div className="mp-app mp-access"><p role="alert">Seu usuário não possui liberação para esta tela. Solicite acesso ao administrador.</p><a href="/">Voltar ao sistema</a></div>
  );
  return <MaintenanceForm key={user.id} user={user} canRegister={canRegister} canReview={canReview} canPay={canPay} canPost={canPost} canReimburse={canReimburse} embedded={embedded}/>;
}

export function sanitizeAmount(raw) {
  const cleaned = raw.replace(/[^0-9,.]/g, "");
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "")
    : cleaned.replace(".", ",");
  const [integer, ...fraction] = normalized.split(",");
  return (
    integer.replace(/^0+(?=\d)/, "").slice(0, 6) +
    (fraction.length
      ? `,${fraction.join("").replace(/\D/g, "").slice(0, 2)}`
      : "")
  );
}

export function FleetSelect({ fleet, value, onChange, disabled, loading }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef(null);
  const options = fleet.filter((item) => item.includes(value));
  const choose = (item) => {
    onChange(item);
    input.current?.focus();
    setOpen(false);
    setActive(-1);
  };
  useEffect(() => {
    if (open && active >= 0)
      document
        .getElementById(`mp-fleet-option-${active}`)
        ?.scrollIntoView?.({ block: "nearest" });
  }, [active, open]);
  return (
    <div
      className="mp-fleet-select"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setActive(-1);
        }
      }}
    >
      <label htmlFor="mp-plate-search">Placa do veículo</label>
      <div
        className={`mp-fleet-control ${open ? "is-open" : ""} ${value ? "has-value" : ""}`}
      >
        <span className="mp-fleet-icon">
          <Icon name="truck" size={18} />
        </span>
        <input
          ref={input}
          id="mp-plate-search"
          className="mp-plate-input"
          role="combobox"
          aria-expanded={open}
          aria-controls="mp-fleet-plates"
          aria-autocomplete="list"
          aria-activedescendant={
            open && active >= 0 ? `mp-fleet-option-${active}` : undefined
          }
          disabled={disabled}
          value={value}
          placeholder={loading ? "Carregando…" : "Buscar placa"}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={8}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            onChange(normalize(event.target.value));
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              setActive(-1);
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActive((index) =>
                options.length
                  ? (index +
                      (event.key === "ArrowDown" ? 1 : -1) +
                      options.length) %
                    options.length
                  : -1,
              );
            }
            if (event.key === "Enter" && open) {
              event.preventDefault();
              if (options[active] || options.length === 1)
                choose(options[active] || options[0]);
            }
          }}
        />
        {value && (
          <button
            type="button"
            type="button"
            className="mp-clear-plate"
            aria-label="Limpar placa selecionada"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange("");
              input.current?.focus();
              setOpen(false);
              setActive(-1);
            }}
          >
            ×
          </button>
        )}
        <button
          type="button"
          className="mp-fleet-toggle"
          aria-label={
            open ? "Fechar placas da frota" : "Mostrar placas da frota"
          }
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (open) setOpen(false);
            else {
              input.current?.focus();
              setOpen(true);
            }
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>
      {open && !disabled && (
        <div className="mp-fleet-dropdown">
          <div className="mp-fleet-caption">
            PLACAS DA FROTA <span>{options.length}</span>
          </div>
          <div id="mp-fleet-plates" role="listbox" aria-label="Placas da frota">
            {options.map((item, index) => (
              <div
                role="option"
                aria-selected={value === item}
                id={`mp-fleet-option-${index}`}
                key={item}
                className={`mp-fleet-option ${index === active ? "is-active" : ""}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(item)}
              >
                <span className="mp-fleet-option-icon">
                  <Icon name="truck" size={17} />
                </span>
                <strong>{item}</strong>
                {value === item && <Icon name="check" size={16} />}
              </div>
            ))}
          </div>
          {!options.length && (
            <p className="mp-fleet-empty">Nenhuma placa encontrada.</p>
          )}
        </div>
      )}
    </div>
  );
}


export function MaintenanceDialog({ children, onClose, saving, step }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = window.document.activeElement;
    const overflow = window.document.body.style.overflow;
    dialog.showModal();
    window.document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      window.document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  useEffect(() => {
    ref.current.querySelector("[data-step-title]")?.focus();
    ref.current.querySelector(".mp-wizard-body")?.scrollTo?.(0, 0);
  }, [step]);
  return (
    <dialog
      ref={ref}
      className="mp-dialog"
      aria-labelledby="mp-edit-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      {children}
    </dialog>
  );
}

function MaintenanceForm({
  user,
  canRegister,
  canReview,
  canPay,
  canPost,
  canReimburse,
  embedded,
}) {
  const duplicateNotice=useExpenseDuplicateWarning();
  const [driverWizard, setDriverWizard] = useState(null);
  const [maintenanceDraft] = useState(()=>readExpenseDraft(user,"maintenance"));
  const [documentType,setDocumentType] = useState(maintenanceDraft?.documentType || "");
  const [tireFireNumber,setTireFireNumber] = useState(maintenanceDraft?.tireFireNumber || "");
  const [tire,setTire] = useState(maintenanceDraft?.tire || null);
  const [expenseTrip,setExpenseTrip] = useState(maintenanceDraft?.expenseTrip || null);
  const [receiptReason,setReceiptReason] = useState(maintenanceDraft?.receiptReason || "");
  const [maintenancePhotos,setMaintenancePhotos] = useState(maintenanceDraft?.photos || {});
  const [photoBusy,setPhotoBusy] = useState(false);
  const [receiptView, setReceiptView] = useState(null);
  const [sourceFilter, setSourceFilter] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [editing, setEditing] = useState(null);
  const [expenseDate, setExpenseDate] = useState(maintenanceDraft?.expenseDate || today);
  const [repaymentRecord,setRepaymentRecord]=useState(null);
  const [repaymentFilter,setRepaymentFilter]=useState(()=>canPay&&new URLSearchParams(window.location.search).get('devolucao')==='open'?'open':'');
  const [reimbursementRecord,setReimbursementRecord] = useState(null);
  const [paymentRecord, setPaymentRecord] = useState(null);
  const [paymentDate, setPaymentDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [paymentMethodsLoading, setPaymentMethodsLoading] = useState(false);
  const [paymentMethodsError, setPaymentMethodsError] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [reviewRecord,setReviewRecord] = useState(null);
  const [undoReviewRecord,setUndoReviewRecord] = useState(null);
  const [postingRecord,setPostingRecord] = useState(null);
  const [correctionRecord,setCorrectionRecord] = useState(null);
  const [reimbursementReviewOpen,setReimbursementReviewOpen] = useState(false);
  const [reimbursementFilter,setReimbursementFilter] = useState("");
  const effectiveReimbursementFilter=reimbursementFilter;
  const [paidFilter, setPaidFilter] = useState("");
  const [postedFilter, setPostedFilter] = useState("");
  const [document, setDocument] = useState(maintenanceDraft?.document || "");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchMode,setSearchMode]=useState("contains");
  const [textSearch, setTextSearch] = useState(() => user.admin ? new URLSearchParams(window.location.search).get("placa") || "" : "");
  const [vehicleFilter,setVehicleFilter]=useState("");
  const [tripFilter, setTripFilter] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [history, setHistory] = useState(null);
  const [records, setRecords] = useState([]);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [recordsAttempt, setRecordsAttempt] = useState(0);
  const [recordsError, setRecordsError] = useState("");
  const [reimbursementCheckedAt,setReimbursementCheckedAt]=useState(null);
  const [reimbursementWarning,setReimbursementWarning]=useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [withoutVehicle,setWithoutVehicle]=useState(user.expenseProfile !== "motorista" && maintenanceDraft?.service === "Outros" && Boolean(maintenanceDraft?.withoutVehicle));
  const [plate, setPlate] = useState(maintenanceDraft?.plate || "");
  const [fleet, setFleet] = useState([]);
  const [fleetLoading, setFleetLoading] = useState(true);
  const [fleetError, setFleetError] = useState("");
  const [fleetAttempt, setFleetAttempt] = useState(0);
  const [expenseAccess, setExpenseAccess] = useState(null);
  const isDriver = user.expenseProfile === "motorista";
  useEffect(() => {
    if (!isDriver || wizardOpen || driverWizard) return;
    const refresh = () => setFleetAttempt(n => n + 1);
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [isDriver, wizardOpen, driverWizard]);
  const [filter, setFilter] = useState(canReview && !canPay && !canPost ? "unchecked" : "all");
  const [amount, setAmount] = useState(maintenanceDraft?.amount || "");
  const [supplier, setSupplier] = useState(maintenanceDraft?.supplier || { nome: "" });
  const [paymentDetails,setPaymentDetails] = useState(maintenanceDraft?.paymentDetails ?? null);
  const [savedMaintenance,setSavedMaintenance] = useState(null);
  const author = user.nome || user.login;
  const [service, setService] = useState(maintenanceDraft?.service || "Borracharia");
  const [subtype,setSubtype] = useState(maintenanceDraft?.subtype || "");
  const [note, setNote] = useState(maintenanceDraft?.note || "");
  const [reimbursementExpected,setReimbursementExpected] = useState(maintenanceDraft?.reimbursementExpected ?? false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const draftWarning = useExpenseDraft(user,"maintenance",editing,{withoutVehicle,reimbursementExpected,expenseDate,document,plate,amount,service,subtype,note,supplier,receiptReason,documentType,tireFireNumber,tire,expenseTrip,paymentDetails,photos:maintenancePhotos},wizardOpen && !completed);
  useEffect(() => {
    let active = true;
    setFleetLoading(true);
    setFleetError("");
    window.RB_API.listVeiculosPlantao()
      .then((data) => {
        if (!Array.isArray(data.veiculos))
          throw new Error("Resposta inválida ao consultar a frota.");
        if (active) setExpenseAccess(data.access || null);
        if (active)
          setFleet(
            [
              ...new Set(
                data.veiculos
                  .map((v) => normalize(String(v.placa || "")))
                  .filter(Boolean),
              ),
            ].sort(),
          );
      })
      .catch((error) => {
        if (active) {
          setFleet([]);
          setExpenseAccess(null);
          setFleetError(error.message || "Não foi possível carregar a frota.");
        }
      })
      .finally(() => {
        if (active) setFleetLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fleetAttempt]);
  const manager = !isDriver;
  useEffect(() => {
    let active = true;
    setRecordsLoading(true);
    setRecordsError("");
    window.RB_API.listPlantao(false)
      .then((data) => {
        if (active) {setRecords(data.records);setReimbursementWarning(data.reimbursementWarning || "");setReimbursementCheckedAt(data.reimbursementCheckedAt || null);}
      })
      .catch((error) => {
        if (active)
          setRecordsError(
            error.message || "Não foi possível carregar os lançamentos.",
          );
      })
      .finally(() => {
        if (active) setRecordsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [manager, recordsAttempt]);
  async function refreshReimbursement(id) {
    const data=await window.RB_API.listPlantao(false);
    const updated=data.records.find(row=>row.id===id);
    if(!updated)throw new Error('Despesa não encontrada. Atualize a lista para conferir.');
    setRecords(data.records);
    setReimbursementWarning(data.reimbursementWarning || '');
    setReimbursementCheckedAt(data.reimbursementCheckedAt || null);
    setReimbursementRecord(current=>current?.id===id?updated:current);
    return updated;
  }
  const recordTrip = r => r.unloading?.trip || r.trip;
  const tripKey = trip => trip ? `${trip.company}:${trip.number}` : "unlinked";
  const tripOptions = [...new Map(records.map(recordTrip).filter(Boolean).map(trip=>[tripKey(trip),trip])).entries()]
    .sort((a,b)=>String(a[1].number).localeCompare(String(b[1].number),undefined,{numeric:true}));
  const contextual = records.filter(
    (r) =>
      (!manager || !sourceFilter || (r.authorProfile || "unknown") === sourceFilter) &&
      (!repaymentFilter || (r.repayment?.status || 'none')===repaymentFilter) &&
      matchesExpenseVehicle(r,vehicleFilter) &&
      (!tripFilter || tripKey(recordTrip(r)) === tripFilter) &&
      (!dateFrom || expenseDay(r) >= dateFrom) &&
      (!dateTo || expenseDay(r) <= dateTo) &&
      matchesExpenseSearch(r,textSearch,searchMode),
  );
  const duplicates = new Set();
  const duplicateKeys = new Map();
  for (const r of records) {
    const supplierKey = (r.supplier || "").trim().toLowerCase();
    const keys = [
      JSON.stringify([
        r.plate,
        expenseDay(r),
        r.amount,
        r.service,
        supplierKey,
        ...(r.service==='Descarga' ? [r.unloading?.trip?.company,r.unloading?.trip?.number,r.unloading?.cte?.company,r.unloading?.cte?.series,r.unloading?.cte?.code] : []),
      ]),
    ];
    if (r.document && supplierKey)
      keys.push(
        JSON.stringify([
          supplierKey,
          r.document.toUpperCase().replace(/[^A-Z0-9]/g, ""),
        ]),
      );
    for (const key of keys) {
      if (duplicateKeys.has(key)) {
        duplicates.add(r.id);
        duplicates.add(duplicateKeys.get(key));
      } else duplicateKeys.set(key, r.id);
    }
  }
  function cancelEdit() {
    setTire(null);
    setPaymentDetails(null);setSavedMaintenance(null);
    setReceiptReason("");setMaintenancePhotos({});setDocumentType("");setTireFireNumber("");setExpenseTrip(null);
    setStep(0);
    setEditing(null);
    setAmount("");
    setNote("");
    setReimbursementExpected(false);
    setSupplier({ nome: "" });
    setDocument("");
    setExpenseDate(today());
    setError("");
    setPlate("");
    setWithoutVehicle(false);
    setService("Borracharia");
    setSubtype("");
  }
  function editRecord(r) {
    if (saving || user.readOnly || isExpenseChecked(r) || r.paid) return;
    if (r.source === "motorista" && r.service !== 'Borracharia') { setDriverWizard({record:r}); return; }
    const draft = readExpenseDraft(user,"maintenance",r);
    setReceiptReason(draft?.receiptReason ?? r.receiptReason ?? "");
    setDocumentType(draft?.documentType ?? r.documentType ?? "");
    setTireFireNumber(draft?.tireFireNumber ?? r.tireFireNumber ?? "");
    setTire(draft?.tire !== undefined ? draft.tire : r.tire ?? null);
    setExpenseTrip(draft?.expenseTrip ?? (r.trip ? {trip:r.trip} : null));
    setMaintenancePhotos(draft?.photos || {});
    setPaymentDetails(draft?.paymentDetails !== undefined ? draft.paymentDetails : r.paymentDetails ?? null);
    setEditing(r);
    setWithoutVehicle(!isDriver && (draft?.service ?? r.service) === "Outros" && (draft?.withoutVehicle ?? !r.plate));
    setPlate(draft?.plate ?? r.plate);
    setAmount(draft?.amount ?? r.amount.toFixed(2).replace(".", ","));
    setService(draft?.service ?? r.service);
    setSubtype(draft?.subtype ?? r.subtype ?? "");
    setNote(draft?.note ?? r.note ?? "");
    setSupplier(draft?.supplier ?? {
      nome: r.supplier || "",
      codigo: r.supplierCode,
      empresa: r.supplierCompany,
    });
    setExpenseDate(draft?.expenseDate ?? expenseDay(r));
    setDocument(draft?.document ?? r.document ?? "");
    setMessage("");
    setError("");
    setStep(0);
    setCompleted(false);
    setWizardOpen(true);
  }
  async function deleteRecord(r) {
    if (savingRef.current || deleteReason.trim().length < 5) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      await window.RB_API.deletePlantao(
        r.id,
        { version: r.version, reason: deleteReason.trim() },
        false,
      );
      setRecords((items) => items.filter((item) => item.id !== r.id));
      setDeleting(null);
      setDeleteReason("");
      if (editing?.id === r.id) cancelEdit();
      setMessage(
        "Lançamento excluído. O motivo e o histórico foram preservados.",
      );
    } catch (error) {
      setError(error.message || "Não foi possível excluir.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  async function showReceipt(r) {
    setReceiptView({id:r.id,loading:true});
    try {
      const result = await window.RB_API.receiptPlantao(r.id, false);
      setReceiptView(current => current?.id === r.id ? {id:r.id,receipt:result.receipt,photos:result.photos} : current);
    } catch(error) {setReceiptView(current => current?.id === r.id ? {id:r.id,error:error.message} : current);}
  }
  async function showHistory(r) {
    setHistory({ id: r.id, loading: true, items: [] });
    try {
      const result = await window.RB_API.historyPlantao(r.id, false);
      setHistory((current) =>
        current?.id === r.id ? { id: r.id, items: result.history } : current,
      );
    } catch (error) {
      setHistory((current) =>
        current?.id === r.id
          ? { id: r.id, items: [], error: error.message }
          : current,
      );
    }
  }
  const matchesStatus = (r,key) => key === "all" || (key === "pending" ? r.paid !== true : key === "unchecked" ? !isExpenseChecked(r) : key === "checked" ? isExpenseChecked(r) : r.posted !== true);
  const scoped = contextual.filter(r=>matchesExpenseFlag(r.paid,paidFilter) && matchesExpenseFlag(r.posted,postedFilter));
  const refundRecords=scoped.filter(r=>matchesStatus(r,filter));
  const visible = refundRecords
    .filter(r => matchesReimbursement(r,effectiveReimbursementFilter))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  async function updateControl(record, field, value, extra = {}) {
    if (user.readOnly || savingRef.current || !(field === "paymentDate" ? canPay : field === "posted" ? canPost : field === "reimbursement" ? canReimburse : false)) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const result = await window.RB_API.updatePlantaoControl(record.id, { version: record.version, [field]: value, ...extra }, false);
      setRecords(items => items.map(item => item.id === record.id ? {...result.record,...(field!=="reimbursement" && item.reimbursement?.erpDocument ? {reimbursement:item.reimbursement,reimbursementSync:item.reimbursementSync} : {})} : item));
      setHistory(null);
      setMessage("Controle atualizado e registrado no histórico.");
      return true;
    } catch (error) {
      const message = error.message || "Não foi possível atualizar o controle.";
      if (field === "paymentDate") setPaymentError(message);
      else setError(message);
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  async function loadPaymentMethods() {
    setPaymentMethodsLoading(true);
    setPaymentMethodsError("");
    setPaymentMethods([]);
    try {
      const result = await window.RB_API.listPlantaoPaymentMethods();
      setPaymentMethods(result.methods);
      if (!result.methods.length) setPaymentMethodsError("Nenhuma forma de pagamento ativa no cadastro.");
    } catch {
      setPaymentMethodsError("Não foi possível carregar as formas de pagamento.");
    } finally { setPaymentMethodsLoading(false); }
  }
  function openPayment(record) {
    if (!canPay || user.readOnly) return;
    setPaymentRecord(record);
    setPaymentDate(record.paymentDate || today());
    setPaymentMethod(record.paymentMethod ? `${record.paymentMethod.company}:${record.paymentMethod.code}` : "");
    setPaymentError("");
    loadPaymentMethods();
  }
  async function savePayment(event) {
    event.preventDefault();
    if (!paymentDate || paymentDate > today()) {
      setPaymentError("Informe a data do pagamento, sem data futura.");
      return;
    }
    const method = paymentMethods.find(item => `${item.company}:${item.code}` === paymentMethod);
    if (!method || paymentMethodsLoading || paymentMethodsError) {
      setPaymentError("Selecione uma forma de pagamento do cadastro.");
      return;
    }
    setPaymentError("");
    if (await updateControl(paymentRecord, "paymentDate", paymentDate, {paymentMethod:{code:method.code,company:method.company}})) setPaymentRecord(null);
  }
  async function confirmRecord(record, changes = {}) {
    if (!canReview || user.readOnly || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const result = await window.RB_API.checkPlantao(
        record.id,
        record.version,
        changes,
      );
      setRecords((items) =>
        items.map((item) => (item.id === record.id ? {...result.record,...(item.reimbursement?.erpDocument ? {reimbursement:item.reimbursement,reimbursementSync:item.reimbursementSync} : {})} : item)),
      );
      setHistory(null);
      setMessage(changes.checked === false ? `Conferência da placa ${record.plate} desfeita.` : `Lançamento da placa ${record.plate} conferido.`);
      return true;
    } catch (error) {
      setError(error.message || "Não foi possível atualizar a conferência.");
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  function openWizard() {
    if (!canRegister || user.readOnly) return;
    if (isDriver && !editing) {if(plate !== (fleet[0] || '')){setTire(null);setTireFireNumber('');}setPlate(fleet[0] || "");}
    setMessage("");
    setError("");
    setCompleted(false);
    setWizardOpen(true);
  }
  function closeWizard() {
    if (savingRef.current || photoBusy) return;
    setWizardOpen(false);
    setError("");
    if (completed) {
      setStep(0);
      setCompleted(false);
    }
  }
  function advance(event) {
    event.preventDefault();
    if (savingRef.current || photoBusy) return;
    setError("");
    if (step === 0) {
      if (!withoutVehicle && (fleetLoading || fleetError || !fleet.includes(plate))) {
        setError("Selecione uma placa cadastrada na frota.");
        return;
      }
      const value = Number(amount.replace(/\./g, "").replace(",", "."));
      if (!Number.isFinite(value) || value <= 0 || value > 999999.99) {
        setError(
          "Informe um valor entre R$ 0,01 e R$ 999.999,99. Exemplo: 180,00.",
        );
        return;
      }
      if (!expenseDate || expenseDate > today()) {
        setError("Informe a data da despesa, sem data futura.");
        return;
      }
    }
    if (step === 1) {
      if (service === "Outros" && !subtype && !note.trim()) {setError("Descreva a despesa para a conferência.");return;}
      if (!supplier.nome.trim()) {setError("Informe o fornecedor, mesmo que não esteja cadastrado.");return;}
      if (!documentType) {setError("Selecione o tipo de documento fiscal ou informe que não há documento.");return;}
      if (documentType === 'nf_servico' && !document.trim()) {setError("Informe o número da nota fiscal de serviço.");return;}
      const hasInvoice = maintenancePhotos.invoice !== undefined ? Boolean(maintenancePhotos.invoice) : Boolean(editing?.photoKinds?.invoice || editing?.hasReceipt);
      if (!hasInvoice && receiptReason.trim().length < 10) {
        setError("Anexe a nota ou justifique a ausência com pelo menos 10 caracteres.");
        return;
      }
    }
    if (step < 2) setStep((n) => n + 1);
    else submit(event);
  }
  async function submit(event) {
    event.preventDefault();
    if (
      !canRegister ||
      user.readOnly ||
      savingRef.current || photoBusy
    )
      return;
    if (!expenseDate || expenseDate > today()) {
      setError("Informe a data da despesa, sem data futura.");
      return;
    }
    const value = Number(amount.trim().replace(/\./g, "").replace(",", "."));
    if (!withoutVehicle && (fleetLoading || fleetError || !fleet.includes(plate))) {
      setError("Selecione uma placa cadastrada na frota.");
      return;
    }
    if (
      !/^\d+(?:\.\d{3})*(?:,\d{1,2})?$/.test(amount.trim()) ||
      !Number.isFinite(value) ||
      value <= 0 ||
      value > 999999.99
    ) {
      setError(
        "Informe um valor entre R$ 0,01 e R$ 999.999,99. Exemplo: 180,00.",
      );
      return;
    }
    if (!window.RB_AUTH.getToken() || !author) {
      setError("Entre no sistema novamente para registrar a manutenção.");
      return;
    }
    if (!paymentDetails?.holderName?.trim() || !paymentDetails?.pixKey?.trim()) {setError("Preencha o nome do titular e a chave PIX para registrar a manutenção.");return;}
    const hasInvoice=maintenancePhotos.invoice !== undefined ? Boolean(maintenancePhotos.invoice) : Boolean(editing?.photoKinds?.invoice || editing?.hasReceipt);
    if (!hasInvoice && receiptReason.trim().length<10) {setError("Anexe a nota ou justifique a ausência com pelo menos 10 caracteres.");return;}
    if (!supplier.nome.trim() || !documentType || (documentType==='nf_servico' && !document.trim())) {setError("Informe o fornecedor, o tipo de documento e o número da nota fiscal de serviço, quando aplicável.");return;}
    savingRef.current = true;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const body = {
        ...(!editing ? {reimbursementExpected} : {}),
        expenseDate,
        receiptReason,photos:maintenancePhotos,documentType,
        tireFireNumber:!withoutVehicle && service === 'Borracharia' && (!tire || tire.plate === plate) ? tireFireNumber.trim() : '',
        tire:!withoutVehicle && service === 'Borracharia' && tire?.plate === plate ? {code:tire.code,company:tire.company} : null,
        trip:!withoutVehicle && expenseTrip?.trip ? {company:expenseTrip.trip.company,number:expenseTrip.trip.number} : null,
        document: document.trim(),
        plate:withoutVehicle ? "" : plate,
        withoutVehicle,
        amount: value,
        service,
        subtype,
        note: note.trim(),
        supplier: supplier.nome.trim(),
        paymentDetails:paymentDetails ? {holderName:paymentDetails.holderName.trim(),pixKey:paymentDetails.pixKey.trim()} : null,
        supplierCode: supplier.codigo ?? null,
        supplierCompany: supplier.empresa ?? null,
      };
      if(!await duplicateNotice.check(body,editing?.id))return;
      const result = editing
        ? await window.RB_API.updatePlantao(
            editing.id,
            { ...body, version: editing.version },
            false,
          )
        : await window.RB_API.createPlantao(body);
      setRecords((items) =>
        editing
          ? items.map((r) => (r.id === editing.id ? result.record : r))
          : [result.record, ...items],
      );
      setSavedMaintenance(result.record);
      setPaymentDetails(null);
      setCompleted(true);
      try {clearExpenseDraft(user,"maintenance",editing);} catch { /* Expense already saved. */ }
      setReceiptReason("");setMaintenancePhotos({});setDocumentType("");setTireFireNumber("");setTire(null);setExpenseTrip(null);
      setPlate("");
      setWithoutVehicle(false);
      setService("Borracharia");
      setSubtype("");
      setEditing(null);
      setDocument("");
      setExpenseDate(today());
      setAmount("");
      setNote("");
    setReimbursementExpected(false);
      setSupplier({ nome: "" });
      setFilter("all");
      setMessage(
        editing
          ? "Lançamento atualizado. A alteração ficou registrada no histórico."
          : "Manutenção registrada! Ela já aparece no histórico e aguarda conferência.",
      );
    } catch (error) {
      setError(error.message || "Não foi possível salvar o lançamento.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  const renderExpenseRecord = (r) => (
                  <div className="mp-record mp-record-compact" key={r.id}>
                    <ExpenseDetailStatus record={r}/>
                    <div className="mp-record-main">
                      <span
                        className={`mp-service-icon ${r.service === "Elétrica" ? "peach" : ""}`}
                      >
                        <Icon name="tool" size={23} />
                      </span>
                      <div className="mp-record-description">
                        <span className="mp-plate-badge">
                          <Icon name="truck" size={15} />
                          {r.plate || 'Sem veículo'}
                        </span>
                        <h3>{expenseTitle(r)}</h3>
                        {manager && <span className="driver-source-tag">{r.authorProfile === "motorista" ? "Motorista" : r.authorProfile === "colaborador" ? "Colaborador" : "Perfil não registrado"}</span>}
                        {r.supplier && (
                          <p className="mp-record-supplier">{supplierLabel(r)}</p>
                        )}
                        <p>{r.note || "Sem observação"}</p>
                      </div>
                      <strong>{money(r.amount)}</strong>
                    </div>
                    <ExpenseDetailFacts record={r} onReceipt={showReceipt}/>
                    <section className="mp-detail-section"><h4>Pagamento</h4>
                    <div className="mp-payment-controls mp-financial-status" aria-label="Status financeiro">
                      <div className={`mp-payment-button ${r.paid ? "is-paid" : ""}`}><span><small>PAGAMENTO</small><strong>{r.paymentDate ? `Pago em ${displayDay(r.paymentDate)}` : r.paid ? "Pago · data não informada" : r.paid === false ? "Não pago" : "Não informado"}</strong></span>
                        {canPay && !user.readOnly && <button type="button" className="mp-finance-action" disabled={saving} aria-label={`${r.paid ? "Editar pagamento" : "Registrar pagamento"} — ${r.plate || 'Sem veículo'}`} onClick={()=>openPayment(r)}>{r.paid ? "Editar pagamento" : "Registrar pagamento"}</button>}
                      </div>
                    </div>
                    {canReimburse && !user.readOnly && <ExpenseReimbursement onRefresh={refreshReimbursement} key={`${r.id}:${r.version}`} record={r} disabled={saving || user.readOnly} onSave={value=>updateControl(r,"reimbursement",value)}/>}
                    {r.paymentDetails && <section className="mp-detail-section"><h4>Dados para pagamento</h4><dl className="mp-detail-grid"><div><dt>Titular da conta</dt><dd>{r.paymentDetails.holderName}</dd></div><div><dt>Chave PIX</dt><dd>{r.paymentDetails.pixKey}</dd></div></dl></section>}
                    {manager ? <details className="mp-finance-share"><summary>Resumo para o financeiro / WhatsApp</summary><ExpenseWhatsappSummary record={r} compact/></details> : <ExpenseWhatsappSummary record={r}/>}
                    {r.paid && <p className="mp-field-help">Forma de pagamento: {r.paymentMethod?.name || "Não informada"}</p>}
                    </section>
                    <section className="mp-detail-section mp-trip-section"><h4>Viagem e documento vinculado</h4>
                    {r.portalTrip && <div className="mp-cost-details"><span>Minha viagem <b>{r.portalTrip.number}</b></span></div>}
                    {!r.unloading && !r.portalTrip && <div className="mp-cost-details"><span>Viagem ERP <b>{r.trip ? `${r.trip.number} · Empresa ${r.trip.company}` : 'Sem viagem vinculada'}</b></span></div>}
                    {r.unloading && <div className="mp-cost-details">
                      <span>Viagem ERP <b>{r.unloading.trip.number} · Empresa {r.unloading.trip.company}</b></span>
                      <span>Documento <b>{cteLabel(r.unloading.cte)}</b></span><span>Itinerário <b>{documentItinerary(r.unloading.cte)}</b></span>
                      <span>Cliente do documento <b>{r.unloading.cte.customerName}</b></span>
                      <span>Situação do reembolso <b>{reimbursementDisplay(r)}</b></span>
                    </div>}
                    </section>
                    <section className="mp-detail-section"><h4>Registro e conferência</h4>
                    {duplicates.has(r.id) && (
                      <p className="mp-duplicate-warning">
                        Possível duplicidade. Compare os comprovantes antes de
                        conferir ou pagar.
                      </p>
                    )}
                    <div className="mp-record-meta">
                      <span>
                        <Icon name="clock" size={13} />
                        Registrado em{" "}
                        {new Date(r.date).toLocaleString("pt-BR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "America/Sao_Paulo",
                        })}
                      </span>
                      <span
                        className={`mp-status ${isExpenseChecked(r) ? "checked" : ""}`}
                      >
                        {isExpenseChecked(r) ? <Icon name="check" size={12} /> : <i />}
                        {isExpenseChecked(r) ? "Conferido" : "Pendente"}
                      </span>
                    </div>
                    <div className="mp-record-bottom">
                      <span>Registrado por {r.author}</span>

                    </div>
                    {isExpenseChecked(r) && (
                      <p className="mp-checked-detail">
                        {r.checkedBy ? `Conferido por ${r.checkedBy}` : "Conferido por usuário autorizado"}
                        {r.checkedAt
                          ? ` em ${new Date(r.checkedAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`
                          : ""}
                        . Edição e exclusão bloqueadas.
                      </p>
                    )}
                    </section>
                    {r.devolucao && <p>Devolvida para correção · {r.devolucao}</p>}
                    <div className="mp-cost-actions">
                      {canReview && !user.readOnly && !r.paid && !isExpenseChecked(r) && r.authorProfile==='motorista' && <button disabled={saving} onClick={async()=>{
                        const reason=window.prompt("O que o motorista deve corrigir? Informe pelo menos 5 caracteres.");
                        if(!reason)return;
                        setSaving(true);
                        try {await window.RB_API.devolverDespesa(r.id,r.version,reason);setRecordsAttempt(n=>n+1);}
                        catch(error){window.alert(error.message);}finally{setSaving(false);}
                      }}>Devolver ao motorista</button>}
                      {!isExpenseChecked(r) && !r.paid &&
                        !user.readOnly &&
                        (canRegister && (user.admin || String(r.authorId) === String(user.id))) && (
                          <>
                            <button
                              disabled={saving || photoBusy}
                              onClick={() => editRecord(r)}
                            >
                              Editar
                            </button>
                            <button
                              className="mp-delete-action"
                              disabled={saving || photoBusy}
                              onClick={() => {
                                setDeleting(r.id);
                                setDeleteReason("");
                              }}
                            >
                              Excluir
                            </button>
                          </>
                        )}
                      <button
                        onClick={() =>
                          history?.id === r.id
                            ? setHistory(null)
                            : showHistory(r)
                        }
                      >
                        {history?.id === r.id
                          ? "Fechar histórico"
                          : "Histórico"}
                      </button>
                    </div>
                    {deleting === r.id && (
                      <div
                        className="mp-delete-confirm"
                        role="region"
                        aria-label="Confirmar exclusão"
                      >
                        <strong>
                          Excluir {r.plate || 'Sem veículo'} · {money(r.amount)}?
                        </strong>
                        <p>
                          O lançamento sairá da lista. O motivo e os dados serão
                          preservados no histórico.
                        </p>
                        <label>
                          Motivo da exclusão
                          <input
                            autoFocus
                            value={deleteReason}
                            maxLength={300}
                            onChange={(e) => setDeleteReason(e.target.value)}
                            placeholder="Ex.: lançado duas vezes"
                          />
                        </label>
                        <button
                          disabled={saving || deleteReason.trim().length < 5}
                          onClick={() => deleteRecord(r)}
                        >
                          Confirmar exclusão
                        </button>
                        <button
                          disabled={saving || photoBusy}
                          onClick={() => setDeleting(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                    {history?.id === r.id && (
                      <div
                        className="mp-audit-history"
                        role="region"
                        aria-label="Histórico do lançamento"
                      >
                        {history.loading ? (
                          <p role="status">Carregando histórico…</p>
                        ) : history.error ? (
                          <p role="alert">{history.error}</p>
                        ) : history.items.length ? (
                          history.items.map((h, i) => (
                            <div key={i}>
                              <strong>
                                {{
                                  create: "Registrado",
                                  edit: "Editado",
                                  delete: "Excluído",
                                  check: "Conferido",
                                  uncheck: "Conferência desfeita",
                                  status: "Controle atualizado",
                                  open_repayment: "Pendência de devolução aberta",
                                  settle_repayment: "Pendência de devolução baixada",
                                  correct_amount: "Valor corrigido",
                                }[h.evento] || h.evento}
                              </strong>{" "}
                              · {h.usuario_login} ·{" "}
                              {new Date(h.ocorrido_em).toLocaleString("pt-BR", {
                                timeZone: "America/Sao_Paulo",
                              })}
                              {h.evento === "status" && <p>Pagamento: {h.depois?.data_pagamento ? displayDay(String(h.depois.data_pagamento).slice(0,10)) : "Não registrado"} · Forma: {h.depois?.forma_pagamento_nome || "Não informada"}</p>}
                              {h.depois?.reembolso && <p>Reembolso: {reimbursementLabels[h.depois.reembolso.status]} · {h.depois.reembolso.customer} · {h.depois.reembolso.document} {h.depois.reembolso.receivedDate && `· Recebido em ${displayDay(h.depois.reembolso.receivedDate)}`}</p>}
                              {h.depois?.descarga && <p>Descarga · Viagem {h.depois.descarga.trip.number} · {cteLabel(h.depois.descarga.cte)} · {documentItinerary(h.depois.descarga.cte)} · {h.depois.descarga.cte.customerName} · Reembolso: {h.depois.descarga.reimbursement ? 'Sim' : 'Não'}</p>}
                              {["open_repayment","settle_repayment"].includes(h.evento) && h.depois?.pendencia_devolucao && <RepaymentDetails data={h.depois.pendencia_devolucao}/>}
                              {h.evento === "correct_amount" && <p>Valor anterior: {money(Number(h.antes?.valor))} · Novo valor: {money(Number(h.depois?.valor))}<br/>Justificativa: {h.depois?.justificativa_correcao}</p>}
                              {h.evento === "edit" && (
                                <p>
                                  Antes: {h.antes.placa} ·{" "}
                                  {money(Number(h.antes.valor))} ·{" "}
                                  {String(h.antes.data_despesa)} ·{" "}
                                  {h.antes.fornecedor || "Sem fornecedor"} ·{" "}
                                  {h.antes.documento || "Sem comprovante"}
                                  <br />
                                  Depois: {h.depois.placa} ·{" "}
                                  {money(Number(h.depois.valor))} ·{" "}
                                  {String(h.depois.data_despesa)} ·{" "}
                                  {h.depois.fornecedor || "Sem fornecedor"} ·{" "}
                                  {h.depois.documento || "Sem comprovante"} {h.depois.numero_fogo && <>· Pneu: {h.depois.numero_fogo}{h.depois.pneu_vinculado?.positionName ? ` · ${h.depois.pneu_vinculado.positionName}` : ' · informado manualmente'}</>} {manager && <>· Pago: {controlLabel(h.depois.pago)}{h.depois.data_pagamento ? ` em ${displayDay(String(h.depois.data_pagamento).slice(0, 10))}` : ""} · Lançado: {controlLabel(h.depois.lancado)}</>}
                                </p>
                              )}
                            </div>
                          ))
                        ) : (
                          <p>
                            Registro anterior ao histórico de alterações.
                            Lançado por {r.author}.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
  );
  return (
    <div className={`mp-app ${embedded ? "mp-embedded" : ""} ${manager ? "mp-manager" : ""}`}>
      <header className="mp-topbar">
        <a className="mp-brand" href="/manutencao-plantao">
          <img className="mp-client-logo" src="/brand/rodobach.png" alt="Rodobach Transportes Rodoviários" width="191" height="52" />
          <span className="mp-brand-caption">NA ESTRADA, COM VOCÊ.</span>
        </a>
        <a className="mp-test" href="/">
          Voltar ao sistema
        </a>
      </header>
      {driverWizard && <DriverExpenseWizard record={driverWizard.record} user={user} fleet={fleet} fleetLoading={fleetLoading} fleetError={fleetError}
        onRetryFleet={() => setFleetAttempt(n => n + 1)} manager={false} Dialog={MaintenanceDialog} FleetSelect={FleetSelect} sanitizeAmount={sanitizeAmount}
        onMaintenance={receipt => {
          if (receipt) {
            setService(receipt.subtype || "Outros");setSubtype("");
            setWithoutVehicle(false);
            if(receipt.note !== undefined)setNote(receipt.note);
            setMaintenancePhotos(current=>({...current,...receipt.photos}));
            if(receipt.date)setExpenseDate(receipt.date);
            if(receipt.amount) setAmount(receipt.amount);
            if(receipt.supplier) setSupplier({nome:receipt.supplier});
            if(receipt.documentNumber) setDocument(receipt.documentNumber);
            if(!withoutVehicle && receipt.plate && receipt.plate !== plate) {setPlate(receipt.plate);setTire(null);setTireFireNumber('');}
            setStep(0);
          }
          try {clearExpenseDraft(user,"expense");} catch {} setDriverWizard(null); openWizard();
        }}
        onClose={() => setDriverWizard(null)} onSaved={record => {
          setRecords(items => items.some(item => item.id === record.id) ? items.map(item => item.id === record.id ? record : item) : [record, ...items]);
          setHistory(null);
        }} />}
      {reimbursementRecord && canReimburse && <MaintenanceDialog onClose={()=>setReimbursementRecord(null)} saving={saving} step="reimbursement"><div className="mp-form mp-payment-modal mp-reimbursement-modal">
        <header className="mp-reimbursement-header"><h2 id="mp-edit-title" data-step-title tabIndex={-1}>Lançar reembolso</h2>
        <p>{reimbursementRecord.plate || 'Sem veículo'} · {money(reimbursementRecord.amount)}</p></header>
        <ExpenseReimbursement onRefresh={refreshReimbursement} onClose={()=>setReimbursementRecord(null)} initialStatus={reimbursementRecord.reimbursementInitialStatus} record={reimbursementRecord} disabled={saving} onSave={async value=>{const ok=await updateControl(reimbursementRecord,"reimbursement",value);if(ok)setReimbursementRecord(null);return ok;}}/>
      </div></MaintenanceDialog>}
      {reimbursementReviewOpen && manager && <ReimbursementReview records={records} checkedAt={reimbursementCheckedAt} warning={reimbursementWarning} loading={recordsLoading} error={recordsError} onRefresh={()=>setRecordsAttempt(n=>n+1)} Dialog={MaintenanceDialog} onClose={()=>setReimbursementReviewOpen(false)}/>}
      {receiptView && <MaintenanceDialog onClose={() => setReceiptView(null)} saving={false} step="receipt">
        <div className="mp-form mp-payment-modal"><div className="mp-section-title"><h2 id="mp-edit-title" data-step-title tabIndex={-1}>Comprovante da despesa</h2><button className="mp-close" onClick={() => setReceiptView(null)} aria-label="Fechar comprovante">×</button></div>
          {receiptView.loading ? <p role="status">Carregando foto…</p> : receiptView.error ? <p role="alert">{receiptView.error}</p> : <div>{Object.entries(receiptView.photos || {invoice:receiptView.receipt}).filter(([,photo])=>photo).map(([kind,photo])=><figure key={kind}><figcaption>{{odometer:"Painel / hodômetro",pump:"Bomba de combustível",invoice:"Nota / comprovante"}[kind]}</figcaption><img className="driver-receipt" src={photo} alt={kind === "invoice" ? "Foto do comprovante da despesa" : `Foto de ${kind === "pump" ? "bomba" : "painel"}`} /></figure>)}</div>}
          <button type="button" className="mp-cancel-edit" onClick={() => setReceiptView(null)}>Voltar aos detalhes</button>
        </div>
      </MaintenanceDialog>}
      {canReview && reviewRecord && <MaintenanceDialog onClose={()=>setReviewRecord(null)} saving={saving} step="review"><ExpensePosting review record={reviewRecord} onSave={(record,_field,posted,extra)=>confirmRecord(record,{posted,...extra})} onClose={()=>setReviewRecord(null)} saving={saving}/></MaintenanceDialog>}
      {canReview && undoReviewRecord && <MaintenanceDialog onClose={()=>setUndoReviewRecord(null)} saving={saving} step="undo-review"><div className="mp-form mp-payment-modal">
        <header className="mp-section-title"><h2 id="mp-edit-title" data-step-title tabIndex={-1}>Desfazer conferência</h2></header>
        <p>A despesa de {undoReviewRecord.plate}, no valor de {money(undoReviewRecord.amount)}, voltará para a fila de conferência. O pagamento e o documento vinculado serão mantidos.</p>
        {error && <p role="alert" className="mp-feedback error">{error}</p>}
        <div className="mp-payment-modal-actions"><button type="button" className="mp-cancel-edit" disabled={saving} onClick={()=>setUndoReviewRecord(null)}>Cancelar</button><button type="button" className="mp-submit" disabled={saving} onClick={async()=>{if(await confirmRecord(undoReviewRecord,{checked:false}))setUndoReviewRecord(null);}}>{saving ? "Salvando…" : "Confirmar reversão"}</button></div>
      </div></MaintenanceDialog>}
      {canPost && postingRecord && <MaintenanceDialog onClose={()=>setPostingRecord(null)} saving={saving} step="posting"><ExpensePosting record={postingRecord} onSave={updateControl} onClose={()=>setPostingRecord(null)} saving={saving}/></MaintenanceDialog>}
      {repaymentRecord && canPay && !user.readOnly && <MaintenanceDialog step="repayment" saving={saving} onClose={()=>setRepaymentRecord(null)}>
        <ExpenseRepayment record={repaymentRecord} busy={saving} onClose={()=>setRepaymentRecord(null)} onSave={async body=>{
          if(savingRef.current)throw new Error('Aguarde a operação em andamento.');
          savingRef.current=true;setSaving(true);
          try{
            const settle=Boolean(repaymentRecord.repayment);
            const {record}=await window.RB_API.saveRepayment(repaymentRecord.id,body,settle);
            setRecords(items=>items.map(item=>item.id===record.id?{...item,repayment:record.repayment,version:record.version}:item));
            setHistory(null);setMessage(settle?'Devolução recebida e registrada no histórico.':'Pendência de devolução registrada.');
          }finally{savingRef.current=false;setSaving(false);}
        }}/>
      </MaintenanceDialog>}
      {user.admin === true && !isDriver && !user.readOnly && correctionRecord && <MaintenanceDialog onClose={()=>{if(!savingRef.current)setCorrectionRecord(null);}} saving={saving} step="correction"><ExpenseAmountCorrection record={correctionRecord} onClose={()=>setCorrectionRecord(null)} onSave={async body=>{
        if(savingRef.current)throw new Error('Aguarde a operação em andamento.');
        savingRef.current=true;setSaving(true);
        try {
          const result=await window.RB_API.correctPlantaoAmount(correctionRecord.id,body);
          setRecords(items=>items.map(item=>item.id===correctionRecord.id?{...result.record,...(item.reimbursement?.erpDocument?{reimbursement:item.reimbursement,reimbursementSync:item.reimbursementSync}:{})}:item));
          setHistory(null);setMessage('Valor corrigido e registrado no histórico.');
        } finally {savingRef.current=false;setSaving(false);}
      }}/></MaintenanceDialog>}
      {canPay && paymentRecord && (
        <MaintenanceDialog onClose={() => setPaymentRecord(null)} saving={saving} step="payment">
          <form className="mp-form mp-payment-modal mp-payment-entry" onSubmit={savePayment}>
            <header className="mp-section-title">
              <div><p className="mp-eyebrow">CONTROLE FINANCEIRO</p><h2 id="mp-edit-title" data-step-title tabIndex={-1}>Pagamento da manutenção</h2></div>
              <button className="mp-close" type="button" aria-label="Fechar pagamento" disabled={saving || photoBusy} onClick={() => setPaymentRecord(null)}>×</button>
            </header>
            <div className="mp-payment-entry-body">
            <div className="mp-payment-summary"><span>{paymentRecord.plate || 'Sem veículo'} · {paymentRecord.service}</span><strong>{money(paymentRecord.amount)}</strong></div>
            <section className="mp-payment-recipient" aria-label="Dados para pagamento">
              <h3>Dados para pagamento</h3>
              <dl>
                <div><dt>Nome do titular</dt><dd>{paymentRecord.paymentDetails?.holderName?.trim() || "Não informado"}</dd></div>
                <div><dt>Chave Pix</dt><dd>{paymentRecord.paymentDetails?.pixKey?.trim() || "Não informada"}</dd></div>
              </dl>
            </section>
            <label>Data do pagamento<input type="date" value={paymentDate} required max={today()} disabled={saving || photoBusy} onChange={(e) => setPaymentDate(e.target.value)} /></label>
            <PaymentMethodPicker methods={paymentMethods} value={paymentMethod} onChange={setPaymentMethod} loading={paymentMethodsLoading} disabled={saving || paymentMethodsLoading || Boolean(paymentMethodsError)}/>
            {paymentRecord.paymentMethod && !paymentMethodsLoading && !paymentMethods.some(method => `${method.company}:${method.code}` === paymentMethod) && <p className="mp-field-help">Forma registrada anteriormente: {paymentRecord.paymentMethod.name}. Selecione uma opção ativa para salvar.</p>}
            {paymentMethodsError && <div role="alert"><p>{paymentMethodsError}</p><button type="button" onClick={loadPaymentMethods}>Tentar carregar novamente</button></div>}
            <p className="mp-field-help">Ao salvar, a despesa será marcada como paga. A conferência é feita separadamente pelos usuários autorizados.</p>
            {paymentError && <p className="mp-feedback error" role="alert">{paymentError}</p>}
            </div>
            <footer className="mp-payment-entry-footer">
            <div className="mp-payment-modal-actions">
              <button className="mp-cancel-edit" type="button" disabled={saving || photoBusy} onClick={() => setPaymentRecord(null)}>Cancelar</button>
              <button className="mp-submit" type="submit" disabled={saving || !paymentDate || !paymentMethod || paymentMethodsLoading || Boolean(paymentMethodsError)}>{saving ? "Salvando…" : "Salvar pagamento"}<Icon name="check" size={18} /></button>
            </div>
            {paymentRecord.paid && <button className="mp-undo-payment" type="button" disabled={saving || photoBusy} onClick={async () => {
              setPaymentError("");
              if (await updateControl(paymentRecord, "paymentDate", null)) setPaymentRecord(null);
            }}>Remover registro de pagamento</button>}
          </footer>
          </form>
        </MaintenanceDialog>
      )}
      <main className="mp-main">
        <div className="mp-heading"><div><p className="mp-eyebrow">CONTROLE DE DESPESAS</p><h1>Despesas da <em>frota.</em></h1><p className="mp-subtitle">Registre e acompanhe despesas, conferência e pagamentos no mesmo lugar.</p></div></div>
        <div className="mp-layout">
          <section className="mp-entry">
            {!manager && isDriver && <div className="mp-feedback" role="status">
              <strong>{expenseAccess?.driverName || "Seu vínculo de motorista"}</strong>
              <p>{fleetLoading ? "Consultando sua placa na telemetria…" : fleetError || expenseAccess?.message || "Vínculo indisponível."}</p>
              {expenseAccess?.plate && <p>Placa: <strong>{expenseAccess.plate}</strong> · Identificação em {new Date(expenseAccess.observedAt).toLocaleString("pt-BR")}</p>}
              <button type="button" disabled={fleetLoading} onClick={() => setFleetAttempt(n => n + 1)}>Atualizar vínculo</button>
            </div>}
            {canRegister && <div className="driver-start-card">
              <div className="driver-start-top"><span className="driver-road-icon" aria-hidden="true">↗</span><span className="driver-badge">DESPESAS DA FROTA EM UM SÓ LUGAR</span></div>
              <h2>Cada despesa, um registro completo.</h2>
              <p>Escolha o tipo, preencha as etapas e envie para a equipe. Você acompanha tudo por aqui.</p>
              <div className="driver-route"><span>1 · Escolha</span><i /><span>2 · Preencha</span><i /><span>3 · Acompanhe</span></div>
              <button className="mp-submit" disabled={user.readOnly || (isDriver && (fleetLoading || Boolean(fleetError) || !fleet.length))} onClick={() => { if (editing || amount || plate) openWizard(); else setDriverWizard({record:null}); }}><Icon name="plus" />Registrar despesa<Icon name="arrow" /></button>
              <small>{records.length} despesa(s) registrada(s) · Histórico compartilhado da frota.</small>
            </div>}
            {wizardOpen && (
              <MaintenanceDialog
                onClose={closeWizard}
                saving={saving || photoBusy}
                step={completed ? 3 : step}
              >
                {completed ? (
                  <div className="mp-complete">
                    <span className="mp-complete-icon">
                      <Icon name="check" size={36} />
                    </span>
                    <p className="mp-eyebrow">ETAPAS CONCLUÍDAS</p>
                    <h2 id="mp-edit-title" data-step-title tabIndex={-1}>
                      Tudo certo. Pode seguir!
                    </h2>
                    <p role="status">{message}</p>
                    <ExpenseWhatsappSummary record={savedMaintenance}/>
                    <button className="mp-submit" onClick={closeWizard}>
                      Ver lançamentos
                      <Icon name="arrow" />
                    </button>
                  </div>
                ) : (
                  <form
                    className="mp-form mp-wizard"
                    onSubmit={advance}
                    noValidate
                  >
                    <header className="mp-wizard-header">
                      <div className="mp-section-title">
                        <div>
                          <p className="mp-eyebrow">
                            {editing ? "EDITAR LANÇAMENTO" : "NOVA MANUTENÇÃO"}
                          </p>
                          <h2 id="mp-edit-title" data-step-title tabIndex={-1}>
                            {
                              [
                                "Vamos começar pelo básico",
                                "O que foi feito?",
                                "Tudo pronto para registrar?",
                              ][step]
                            }
                          </h2>
                        </div>
                        <button
                          type="button"
                          className="mp-close"
                          aria-label="Fechar lançamento"
                          disabled={saving || photoBusy}
                          onClick={closeWizard}
                        >
                          ×
                        </button>
                      </div>
                      <div
                        className="mp-progress"
                        role="progressbar"
                        aria-label="Progresso do lançamento"
                        aria-valuemin={0}
                        aria-valuemax={3}
                        aria-valuenow={step + 1}
                        aria-valuetext={`Etapa ${step + 1} de 3`}
                      >
                        <span style={{ width: `${((step + 1) / 3) * 100}%` }} />
                      </div>
                      <ol className="mp-steps">
                        {["Veículo e valor", "Detalhes", "Revisão"].map(
                          (label, index) => (
                            <li
                              key={label}
                              className={index <= step ? "is-active" : ""}
                              aria-current={index === step ? "step" : undefined}
                            >
                              <span>
                                {index < step ? (
                                  <Icon name="check" size={13} />
                                ) : (
                                  index + 1
                                )}
                              </span>
                              {index < step ? <button type="button" className="mp-step-back" aria-label={`Voltar para ${label}`} disabled={saving || photoBusy} onClick={() => {setStep(index);setError("");}}>{label}</button> : label}
                            </li>
                          ),
                        )}
                      </ol>
                    </header>
                    <div className="mp-wizard-body">
                      <section hidden={step !== 0}>
                        <p className="mp-step-intro">
                          {withoutVehicle ? "Informe o valor e a data da despesa sem veículo." : "Informe o veículo, o valor e a data da despesa."}
                        </p>
                        <div className="mp-fields">
                        {!isDriver && service === "Outros" && <ExpenseWithoutVehicle value={withoutVehicle} disabled={saving} onChange={value=>{setWithoutVehicle(value);setPlate("");setExpenseTrip(null);setTire(null);setTireFireNumber("");}}/>}
                          {!withoutVehicle && <FleetSelect
                            fleet={fleet}
                            value={plate}
                            loading={fleetLoading}
                            disabled={
                              isDriver ||
                              fleetLoading ||
                              Boolean(fleetError) ||
                              fleet.length === 0
                            }
                            onChange={(value) => {
                              if(value !== plate) {setTire(null);setTireFireNumber('');}
                              setPlate(value);setExpenseTrip(null);
                              setMessage("");
                            }}
                          />}
                          <label>
                            Valor da despesa
                            <div className="mp-money-input">
                              <span>R$</span>
                              <input
                                aria-label="Valor da despesa"
                                value={amount}
                                onChange={(e) =>
                                  setAmount(sanitizeAmount(e.target.value))
                                }
                                onBlur={() => {
                                  if (!amount) return;
                                  const value = Number(
                                    amount.replace(/\./g, "").replace(",", "."),
                                  );
                                  if (Number.isFinite(value))
                                    setAmount(
                                      value.toLocaleString("pt-BR", {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      }),
                                    );
                                }}
                                placeholder="0,00"
                                inputMode="decimal"
                                maxLength={13}
                              />
                            </div>
                          </label>
                        </div>
                        {withoutVehicle ? <p className="mp-field-help">Sem placa e sem viagem vinculada.</p> : fleetLoading ? (
                          <p className="mp-field-help" role="status">
                            Carregando placas da frota…
                          </p>
                        ) : fleetError ? (
                          <div className="mp-feedback error" role="alert">
                            {fleetError}
                            <button
                              type="button"
                              onClick={() => setFleetAttempt((n) => n + 1)}
                            >
                              Tentar novamente
                            </button>
                          </div>
                        ) : (
                          <p className="mp-field-help">
                            {fleet.length
                              ? "Digite para filtrar e selecione uma placa da frota."
                              : "Nenhuma placa disponível na frota."}
                          </p>
                        )}
                        <label>
                          Quem está lançando?
                          <input
                            value={author}
                            readOnly
                            aria-describedby="mp-author-help"
                          />
                        </label>
                        <p className="mp-field-help" id="mp-author-help">
                          Usuário conectado ao sistema.
                        </p>
                        <div className="mp-fields mp-cost-fields">
                          <label>
                            Data da despesa
                            <input
                              type="date"
                              value={expenseDate}
                              max={today()}
                              required
                              onChange={(e) => setExpenseDate(e.target.value)}
                            />
                          </label>
                        </div>
                      </section>
                      <section hidden={step !== 1}>
                        <p className="mp-field-help">{draftWarning || "Rascunho salvo automaticamente neste aparelho, somente para seu usuário."}</p>
                        <button type="button" className="mp-cancel-edit" disabled={saving || photoBusy} onClick={()=>{try {clearExpenseDraft(user,"maintenance",editing);cancelEdit();setWizardOpen(false);} catch {setError("Não foi possível descartar o rascunho.");}}}>Descartar rascunho</button>
                        <p className="mp-step-intro">
                          Mais um passo! Complete os detalhes da manutenção.
                        </p>
                        <fieldset>
                          <legend>Tipo de manutenção</legend>
                          <div className="mp-services">
                            {[
                              "Borracharia",
                              "Mecânica",
                              "Elétrica",
                              "Outros",
                            ].map((item) => (
                              <button
                                type="button"
                                key={item}
                                aria-pressed={service === item}
                                className={service === item ? "selected" : ""}
                                onClick={() => {setService(item);if(item !== "Outros")setWithoutVehicle(false);if(item !== service){setSubtype("");setTire(null);setTireFireNumber('');}}}
                              >
                                {item}
                              </button>
                            ))}
                          </div>
                        </fieldset>
                        {step===1 && <ExpenseSubtype service={service} value={subtype} onChange={setSubtype} disabled={saving || photoBusy}/>}
                        {step===1 && !withoutVehicle && service==='Borracharia' && <ExpenseTirePicker key={`tire:${plate}`}  plate={plate} value={tire?.plate === plate ? tire : null} number={tireFireNumber} onChange={(selected,number)=>{setTire(selected);setTireFireNumber(number);}} disabled={saving || photoBusy}/>}
                        <SupplierSelect
                          value={supplier}
                          onChange={setSupplier}
                        />
                        <ExpenseDocumentFields type={documentType} onTypeChange={setDocumentType} number={document} onNumberChange={setDocument}/>
                        {!editing && <ExpenseReimbursementChoice value={reimbursementExpected} onChange={setReimbursementExpected}/>}
                        {!withoutVehicle && fleet.includes(plate) && <ExpenseUnloading key={plate} plate={plate} value={expenseTrip} onChange={setExpenseTrip} tripOnly/>}
                        <ExpensePhotoAssist photos={maintenancePhotos} knownPhotos={editing?.photoKinds || {}} photoKinds={["invoice"]} suggestionFields={["supplier","documentNumber"]}
                          preparePhoto={prepareReceipt} onPhoto={(kind,photo)=>setMaintenancePhotos(current=>({...current,[kind]:photo}))}
                          onApply={(field,value)=>field==="supplier" ? setSupplier({nome:value}) : field==="documentNumber" ? setDocument(value) : null}
                          onLoadSaved={async()=>editing ? (await window.RB_API.receiptPlantao(editing.id,false)).photos : {}} onBusy={setPhotoBusy} values={{supplier:supplier.nome,documentNumber:document}} />
                        {!(maintenancePhotos.invoice !== undefined ? maintenancePhotos.invoice : editing?.photoKinds?.invoice) && <label>Justificativa sem nota<textarea value={receiptReason} onChange={e=>setReceiptReason(e.target.value)} minLength={10} maxLength={300} placeholder="Explique por que não há nota ou comprovante." /></label>}
                        <label>
                          {service === "Outros" && !subtype ? "Descrição da despesa" : <>Uma observação <span className="mp-optional">(opcional)</span></>}
                          <textarea
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Ex.: troca de pneu na estrada"
                            rows={2}
                            maxLength={300}
                          />
                        </label>
                      </section>
                      {step === 2 && (
                        <section className="mp-review">
                          <p className="mp-step-intro">
                            Última etapa. Revise os dados antes de salvar.
                          </p>
                          <div className="mp-review-total">
                            <span>
                              {plate || 'Sem veículo'} · {expenseTitle({service,subtype,note})}
                            </span>
                            <strong>
                              {money(
                                Number(
                                  amount.replace(/\./g, "").replace(",", "."),
                                ) || 0,
                              )}
                            </strong>
                          </div>
                          <dl>
                            {[
                              ["Data da despesa", displayDay(expenseDate)],
                              ["Fornecedor", supplierLabel(supplier)],
                              ["Tipo de documento", documentTypes[documentType] || "Não informado"],
                              ["Número de fogo", service==='Borracharia' ? tireFireNumber || "Não informado" : "—"],
                              ...(service==='Borracharia' && tire ? [["Pneu vinculado",[tire.positionName,tire.brand,tire.size].filter(Boolean).join(' · ') || 'Identificado no cadastro']] : []),
                              ["Viagem", expenseTrip?.trip?.number || "Sem vínculo"],
                              ...(!editing ? [["Reembolso pelo cliente",reimbursementExpected ? "Sim" : "Não"]] : []),
                              ["Comprovante", document || "Não informado"],
                              ["Nota anexada", (maintenancePhotos.invoice !== undefined ? maintenancePhotos.invoice : editing?.photoKinds?.invoice || editing?.hasReceipt) ? "Sim" : "Não"],
                              ["Justificativa sem nota", receiptReason || "—"],
                              ["Responsável", author],
                              ["Observação", note || "Sem observação"],
                            ].map(([label, value]) => (
                              <div key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                              </div>
                            ))}
                          </dl>
                        </section>
                      )}
                      {step === 2 && <ExpensePaymentDetails required paymentDetails={paymentDetails} setPaymentDetails={setPaymentDetails}/>}
                      {duplicateNotice.warning}
                      {error && (
                        <div className="mp-feedback error" role="alert">
                          {error}
                        </div>
                      )}
                    </div>
                    <footer className="mp-wizard-actions">
                      <button
                        type="button"
                        className="mp-cancel-edit"
                        disabled={saving || photoBusy}
                        onClick={() =>
                          step
                            ? (setStep((n) => n - 1), setError(""))
                            : editing ? closeWizard() : (closeWizard(), setDriverWizard({record:null}))
                        }
                      >
                        {step ? "Voltar" : editing ? "Voltar" : "Voltar ao tipo"}
                      </button>
                      <button
                        className="mp-submit"
                        type="submit"
                        disabled={
                          saving ||
                          photoBusy ||
                          user.readOnly ||
                          (!withoutVehicle && (fleetLoading || Boolean(fleetError) || fleet.length === 0))
                        }
                      >
                        {duplicateNotice.warning ? "Aguardando sua decisão…" : saving
                          ? "Salvando…"
                          : step < 2
                            ? "Continuar"
                            : editing
                              ? "Salvar alterações"
                              : "Registrar manutenção"}
                        <Icon name={step === 2 ? "check" : "arrow"} />
                      </button>
                      <p>
                        Etapa {step + 1} de 3 ·{" "}
                        {step === 2
                          ? "Os dados serão salvos ao confirmar."
                          : "Rascunho salvo neste aparelho."}
                      </p>
                    </footer>
                  </form>
                )}
              </MaintenanceDialog>
            )}
            {error && !wizardOpen && (
              <div className="mp-feedback error" role="alert">
                {error}
              </div>
            )}
            {message && !wizardOpen && (
              <div className="mp-feedback" role="status">
                <Icon name="check" />
                {message}
              </div>
            )}
          </section>
          <section className="mp-history" aria-label="Histórico de manutenções">
            <div className="mp-section-title">
              <div>
                <p className="mp-eyebrow">
                  {manager ? "CONTROLE DE DESPESAS" : "DESPESAS DA FROTA"}
                </p>
                <h2>
                  {manager ? "Lançamentos da frota" : "Todos os lançamentos"}
                </h2>
              </div>

            </div>
            <div className="mp-history-label">
              {manager && <button type="button" className="mp-cancel-edit" disabled={recordsLoading || Boolean(recordsError)} onClick={()=>setReimbursementReviewOpen(true)}>Relatório de despesas</button>}
              <button
                className="mp-cancel-edit"
                disabled={saving || recordsLoading}
                onClick={() => {
                  setDeleting(null);
                  setHistory(null);
                  setRecordsAttempt((n) => n + 1);
                }}
              >
                Atualizar lista
              </button>
            </div>
            {reimbursementCheckedAt && <p className="mp-card-help">Reembolsos consultados no ERP em {new Date(reimbursementCheckedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}. Use Atualizar lista para consultar novamente.</p>}
            {reimbursementWarning && <p role="alert">{reimbursementWarning}</p>}
              {recordsError && (
                <div role="alert">
                  {recordsError}
                  <button
                    type="button"
                    onClick={() => setRecordsAttempt((n) => n + 1)}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
            <ExpenseFilters values={{repayment:repaymentFilter,vehicle:vehicleFilter,text:textSearch,searchMode,dateFrom,dateTo,paid:paidFilter,posted:postedFilter,status:filter,trip:tripFilter,reimbursement:effectiveReimbursementFilter,source:sourceFilter}}
              onChange={(key,value)=>({repayment:setRepaymentFilter,vehicle:setVehicleFilter,text:setTextSearch,searchMode:setSearchMode,dateFrom:setDateFrom,dateTo:setDateTo,paid:setPaidFilter,posted:setPostedFilter,status:setFilter,trip:setTripFilter,reimbursement:setReimbursementFilter,source:setSourceFilter})[key](value)}
              onClear={()=>{setTextSearch("");setSearchMode("contains");setDateFrom("");setDateTo("");setPaidFilter("");setPostedFilter("");setFilter("all");setTripFilter("");setReimbursementFilter("");setSourceFilter("");setRepaymentFilter("");setVehicleFilter("");}}
              trips={tripOptions} manager={manager} today={today} records={visible} cardRecords={contextual} refundRecords={refundRecords} loading={recordsLoading} error={recordsError}/>
            <div className="mp-records">
              {recordsLoading && <p role="status">Carregando lançamentos…</p>}
              {!recordsLoading && !recordsError && visible.length === 0 ? (
                <div className="mp-empty">
                  <Icon name="list" size={32} />
                  <h3>{records.length ? "Nenhuma despesa corresponde aos filtros" : "Nenhum lançamento por aqui"}</h3>
                  <p>
                    {manager
                      ? "Tente outra placa ou outro filtro."
                      : records.length ? "Os registros continuam no histórico. Ajuste os filtros para encontrá-los." : "Ainda não há despesas cadastradas na frota."}
                  </p>
                  {records.length > 0 && <button type="button" className="mp-secondary" onClick={() => { setFilter("all"); setReimbursementFilter(""); setTripFilter(""); setTextSearch("");setSearchMode("contains"); setDateFrom(""); setDateTo(""); setSourceFilter("");setRepaymentFilter("");setVehicleFilter(""); setPaidFilter(""); setPostedFilter(""); }}>Mostrar todo o histórico</button>}
                </div>
              ) : (
                <ExpenseHistory onRepayment={canPay && !user.readOnly ? setRepaymentRecord : undefined} onPayment={canPay && !user.readOnly ? openPayment : undefined} onCorrectAmount={user.admin === true && !isDriver && !user.readOnly ? setCorrectionRecord : undefined} onReimbursement={canReimburse && !user.readOnly ? setReimbursementRecord : undefined} onPosting={canPost && !user.readOnly ? setPostingRecord : undefined} onReview={canReview && !user.readOnly ? setReviewRecord : undefined} onUndoReview={canReview && !user.readOnly ? record=>{setError("");setUndoReviewRecord(record);} : undefined} onReceipt={showReceipt} reviewDisabled={saving || user.readOnly} expandGroups={Boolean(repaymentFilter) || (canReview && filter === "unchecked")} records={visible} isDriver={isDriver && !manager} currentPlate={expenseAccess?.plate} renderRecord={renderExpenseRecord} />
              )}
            </div>
            {!manager && !recordsLoading && !recordsError && <ExpenseSummary records={visible} />}
            <p className="mp-history-help">
              <Icon name="check" size={16} />
              Registrou aqui? Não precisa lembrar depois.
            </p>
          </section>
        </div>
        <footer className="mp-footer">
          <span>
            RODOBACH <b>·</b> Cuidado em cada quilômetro.
          </span>
          <p>
            Lançamentos salvos no sistema. A conferência é exclusiva dos
            usuários autorizados e registra quem conferiu cada manutenção.
          </p>
        </footer>
      </main>

    </div>
  );
}
