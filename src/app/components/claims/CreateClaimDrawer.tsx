import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Plus,
  Trash2,
  Sparkles,
  Calendar,
  User,
  Shield,
  FileCheck,
  CheckCircle2,
  DollarSign,
  Activity,
  AlertCircle,
  Receipt,
  FileText,
  Link2,
  Check,
} from "lucide-react";
import Button from "../ui/Button";
import CPTCodeInput from "../ui/CPTCodeInput";
import ICDCodeInput from "../ui/ICDCodeInput";
import {
  Claim,
  ClaimDocument,
  ClaimDiagnosisCode,
  ClaimServiceLine,
  POPULAR_PAYERS,
  INDIA_PAYERS,
  generateClaimNumber,
  saveClaim,
} from "../../../lib/claimsStore";
import { loadServices, Service } from "../../../lib/servicesStore";
import { getScribeSessions, ScribeSession } from "../../../lib/scribeSessionStore";
import { getICDCodeItem } from "../../../lib/icdCodes";
import { getCPTCodeOption } from "../../../lib/cptCodes";
import { INDIA_PROCEDURES } from "../../../lib/indiaProcedures";
import { useClients } from "../../../lib/clientsStore";
import { useInvoices } from "../../context/InvoiceContext";
import { claimReadiness, raiseClaim } from "../../../lib/claimRaise";
import { defaultWorkflowFor, getClaimWorkflows, isMantraWorkflow, workflowOfClaim } from "../../../lib/claimWorkflows";
import { toast } from "sonner";
import ClaimDocSlots from "./ClaimDocSlots";
import { claimServiceText } from "../../../lib/claimDocs";

interface CreateClaimDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onClaimCreated: (createdClaim: Claim, autoOpenSubmitModal?: boolean) => void;
  initialAppointmentId?: string;
  initialClientId?: string;
  initialInvoiceId?: string;
  initialPatientName?: string;
  initialInsurance?: { payerId: string; policyNo: string; region: "IN" | "US" };
  claimToEdit?: Claim | null;
  /** The workflow selected on the Claims page; decides the default "who works it" choice. */
  initialWorkflowId?: string;
}

export default function CreateClaimDrawer({
  isOpen,
  onClose,
  onClaimCreated,
  initialWorkflowId,
  initialAppointmentId,
  initialClientId,
  initialInvoiceId,
  initialPatientName,
  initialInsurance,
  claimToEdit,
}: CreateClaimDrawerProps) {
  const { clients } = useClients();
  const { invoices } = useInvoices();

  // Cascade Selection States
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>("");

  // Appointment list
  const [appointmentsList, setAppointmentsList] = useState<any[]>([]);
  const [scribeSessionMatch, setScribeSessionMatch] = useState<ScribeSession | null>(null);

  // Form Fields
  const [patientName, setPatientName] = useState("");
  const [patientId, setPatientId] = useState("CL-001");
  const [patientDob, setPatientDob] = useState("");
  const [patientGender, setPatientGender] = useState<"Male" | "Female" | "Other">("Female");
  const [patientAddress, setPatientAddress] = useState("");
  const [patientPhone, setPatientPhone] = useState("");

  // Payer
  const [region, setRegion] = useState<"IN" | "US">(() => (localStorage.getItem("mantra_claim_region") as "IN" | "US") || "IN");
  const [claimType, setClaimType] = useState<"Cashless" | "Reimbursement">("Cashless");
  // Who works the claim: Mantra's claims team, or the clinic itself. Decides the workflow (stages).
  const allWorkflows = useMemo(() => getClaimWorkflows(), [isOpen]);
  const [handledBy, setHandledBy] = useState<"mantra" | "self">("mantra");
  useEffect(() => {
    if (!isOpen) return;
    const existing = claimToEdit ? workflowOfClaim(claimToEdit, allWorkflows) : allWorkflows.find((p) => p.id === initialWorkflowId);
    setHandledBy(existing ? (isMantraWorkflow(existing) ? "mantra" : "self") : "mantra");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialWorkflowId, claimToEdit?.id]);
  const chosenWorkflow = handledBy === "mantra"
    ? defaultWorkflowFor(region === "IN" ? claimType : undefined, allWorkflows)
    : defaultWorkflowFor(region === "IN" ? claimType : undefined, allWorkflows, "self");
  // Once a claim is raised the workflow is fixed (switching mid-claim comes later)
  const workflowLocked = !!claimToEdit?.raisedAt;
  const [preauthRef, setPreauthRef] = useState("");
  const [packageName, setPackageName] = useState("");
  const [selectedPayerId, setSelectedPayerId] = useState(() => (region === "IN" ? INDIA_PAYERS : POPULAR_PAYERS)[0].id);
  const changeRegion = (r: "IN" | "US") => {
    setRegion(r);
    localStorage.setItem("mantra_claim_region", r);
    setSelectedPayerId((r === "IN" ? INDIA_PAYERS : POPULAR_PAYERS)[0].id);
    // CPT is a US code set and the two ICD editions differ, so clear codes carried over from the other region
    setLines((ls) => ls.map((l) => (r === "IN" && /^\d{5}$/.test(l.cptCode) ? { ...l, cptCode: "" } : l)));
    setDiagnoses((ds) => ds.map((d) => (r === "IN" && d.code && !getICDCodeItem(d.code, "IN") ? { ...d, code: "" } : d)));
  };
  const [insuredId, setInsuredId] = useState("");
  const [groupNumber, setGroupNumber] = useState("");

  // Documents for the claims team
  const [documents, setDocuments] = useState<ClaimDocument[]>([]);

  // Clinical & Billing
  const [renderingProviderName, setRenderingProviderName] = useState("Dr. Priya Sharma");
  const [renderingProviderNpi, setRenderingProviderNpi] = useState("1487920194");
  const [billingProviderName, setBillingProviderName] = useState("MantraCare Health Center LLC");
  const [billingProviderNpi, setBillingProviderNpi] = useState("1932840192");
  const [billingProviderTaxId, setBillingProviderTaxId] = useState("XX-XXX4912");
  const [billingProviderAddress, setBillingProviderAddress] = useState("100 Medical Center Way, Suite 400, Chicago, IL 60601");
  const [placeOfService, setPlaceOfService] = useState("11 - Office");
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));

  // Diagnoses (ICD-10)
  const [diagnoses, setDiagnoses] = useState<ClaimDiagnosisCode[]>([
    { pointer: "A", code: "", description: "" },
  ]);

  // Service Lines (CPT)
  const [lines, setLines] = useState<ClaimServiceLine[]>([
    {
      id: "line-" + Date.now(),
      serviceDate: new Date().toISOString().slice(0, 10),
      cptCode: "",
      description: "",
      modifier: "",
      diagnosisPointer: "A",
      units: 1,
      chargeAmount: 0,
    },
  ]);

  // Load available appointments
  useEffect(() => {
    try {
      const saved = localStorage.getItem("appointments_v1") || sessionStorage.getItem("appointments_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAppointmentsList(parsed);
          return;
        }
      }
    } catch {}

    // Fallback default appointments
    setAppointmentsList([
      { id: "apt-101", title: "Comprehensive Eye Exam", clientName: "Sarah Johnson", clientPhone: "+1 (555) 123-4567", serviceId: 1, date: "2026-08-24", time: "10:45", notes: "Cataract review", clientId: "CL-001" },
      { id: "apt-102", title: "Pulmonology Consult", clientName: "Michael Chen", clientPhone: "+1 (555) 234-5678", serviceId: 2, date: "2026-08-24", time: "09:30", notes: "Bronchitis & fever", clientId: "CL-002" },
      { id: "apt-103", title: "Orthopedic Evaluation", clientName: "Emily Davis", clientPhone: "+1 (555) 345-6789", serviceId: 3, date: "2026-08-23", time: "16:15", notes: "Knee osteoarthritis", clientId: "CL-003" },
      { id: "apt-104", title: "Post-Lasik Follow Up", clientName: "Robert Wilson", clientPhone: "+1 (555) 456-7890", serviceId: 4, date: "2026-08-23", time: "14:00", notes: "Post-Lasik follow up", clientId: "CL-004" },
    ]);
  }, [isOpen]);

  // Derived filterings for Client -> Appointment -> Invoice
  const selectedClient = useMemo(() => {
    return clients.find(
      (c) => c.id === selectedClientId || (patientName && c.name?.toLowerCase() === patientName.toLowerCase())
    );
  }, [clients, selectedClientId, patientName]);

  const availableAppointments = useMemo(() => {
    if (!selectedClientId && !patientName) return appointmentsList;
    const filtered = appointmentsList.filter(
      (a) =>
        (selectedClientId && (a.clientId === selectedClientId || String(a.patientId) === selectedClientId)) ||
        (patientName && a.clientName?.toLowerCase() === patientName.toLowerCase())
    );
    return filtered.length > 0 ? filtered : appointmentsList;
  }, [appointmentsList, selectedClientId, patientName]);

  const selectedAppointment = useMemo(() => {
    return appointmentsList.find((a) => String(a.id) === String(selectedAppointmentId));
  }, [appointmentsList, selectedAppointmentId]);

  const availableInvoices = useMemo(() => {
    const list: { invoice: any; isDirectAppointmentMatch: boolean }[] = [];
    const seenIds = new Set<string>();

    if (selectedAppointmentId) {
      invoices.forEach((inv) => {
        const isMatch =
          String(inv.appointmentId) === String(selectedAppointmentId) ||
          (selectedAppointment?.invoiceId && String(inv.id) === String(selectedAppointment.invoiceId));
        if (isMatch) {
          seenIds.add(inv.id);
          list.push({ invoice: inv, isDirectAppointmentMatch: true });
        }
      });
    }

    invoices.forEach((inv) => {
      if (!seenIds.has(inv.id)) {
        const matchClient =
          (selectedClientId && inv.clientId === selectedClientId) ||
          (patientName && inv.clientName?.toLowerCase() === patientName.toLowerCase());
        if (matchClient) {
          seenIds.add(inv.id);
          list.push({ invoice: inv, isDirectAppointmentMatch: false });
        }
      }
    });

    return list;
  }, [invoices, selectedAppointmentId, selectedAppointment, selectedClientId, patientName]);

  const selectedInvoice = useMemo(() => {
    return invoices.find((inv) => String(inv.id) === String(selectedInvoiceId));
  }, [invoices, selectedInvoiceId]);

  // Handler: Selecting a Client
  const handleSelectClient = (clientId: string) => {
    setSelectedClientId(clientId);
    if (!clientId) {
      return;
    }

    const cl = clients.find((c) => c.id === clientId);
    if (!cl) return;

    setPatientName(cl.name);
    setPatientId(cl.id);
    if (cl.phone) setPatientPhone(cl.phone);
    if ((cl as any).dob) setPatientDob((cl as any).dob);
    if ((cl as any).gender) setPatientGender((cl as any).gender);
    if ((cl as any).address || (cl as any).location) {
      setPatientAddress((cl as any).address || (cl as any).location);
    }

    // Auto-select first appointment for this client if available
    const clientAppts = appointmentsList.filter(
      (a) => a.clientId === cl.id || a.clientName?.toLowerCase() === cl.name.toLowerCase()
    );
    if (clientAppts.length > 0) {
      if (!clientAppts.some((a) => String(a.id) === String(selectedAppointmentId))) {
        handleSelectAppointment(String(clientAppts[0].id), clientAppts[0]);
      }
    } else {
      setSelectedAppointmentId("");
      setSelectedInvoiceId("");
    }
  };

  // Handler: Selecting an Appointment Encounter
  const handleSelectAppointment = (aptId: string, directApptObj?: any) => {
    setSelectedAppointmentId(aptId);
    if (!aptId) {
      setScribeSessionMatch(null);
      setSelectedInvoiceId("");
      return;
    }

    const appt = directApptObj || appointmentsList.find((a) => String(a.id) === String(aptId));
    if (!appt) return;

    // A workflow can be assigned to services (in the workflow editor). If this visit's service is one, follow it.
    if (!workflowLocked && appt.serviceId != null) {
      const routed = allWorkflows.find((p) => p.assignedServiceIds?.some((id) => String(id) === String(appt.serviceId)));
      if (routed) setHandledBy(isMantraWorkflow(routed) ? "mantra" : "self");
    }

    if (appt.clientName) setPatientName(appt.clientName);
    if (appt.clientPhone) setPatientPhone(appt.clientPhone);
    if (appt.clientId) {
      setPatientId(appt.clientId);
      if (!selectedClientId || selectedClientId !== appt.clientId) {
        setSelectedClientId(appt.clientId);
      }
    }
    if (appt.date) {
      setServiceDate(appt.date);
      setLines((prev) => prev.map((l) => ({ ...l, serviceDate: appt.date })));
    }

    // Link AI Scribe ICD-10 Code
    const scribeSessions = getScribeSessions();
    const matchingSession = scribeSessions.find(
      (s) =>
        (appt.clientId && s.clientId === appt.clientId) ||
        (s.clientName && s.clientName.toLowerCase() === appt.clientName.toLowerCase()) ||
        (s.appointmentId && String(s.appointmentId) === String(aptId))
    );

    if (matchingSession && matchingSession.extractedData) {
      setScribeSessionMatch(matchingSession);
      if (matchingSession.doctorName) setRenderingProviderName(matchingSession.doctorName);
      if (matchingSession.patientAge) {
        const estYear = new Date().getFullYear() - matchingSession.patientAge;
        setPatientDob(`${estYear}-05-10`);
      }
      if (matchingSession.patientGender) {
        setPatientGender(matchingSession.patientGender as any);
      }

      const primaryCode = matchingSession.extractedData.icd10Code || (matchingSession.extractedData.diagnosis.toLowerCase().includes("cataract") ? "H25.11" : matchingSession.extractedData.diagnosis.toLowerCase().includes("bronchitis") ? "J20.9" : "M17.0");
      const icdOpt = getICDCodeItem(primaryCode);

      const newDiags: ClaimDiagnosisCode[] = [
        {
          pointer: "A",
          code: primaryCode,
          description: icdOpt ? icdOpt.shortDescription : matchingSession.extractedData.diagnosis,
        },
      ];

      if (matchingSession.extractedData.secondaryDiagnosis && matchingSession.extractedData.secondaryDiagnosis.length > 0) {
        const secText = matchingSession.extractedData.secondaryDiagnosis[0];
        const secCode = secText.toLowerCase().includes("hypertension") ? "I10" : secText.toLowerCase().includes("diabetes") ? "E11.9" : "F41.1";
        const secOpt = getICDCodeItem(secCode);
        newDiags.push({
          pointer: "B",
          code: secCode,
          description: secOpt ? secOpt.shortDescription : secText,
        });
      }

      setDiagnoses(newDiags);
    } else {
      setScribeSessionMatch(null);
    }

    // Auto-match invoice against this appointment
    const matchedInvoice = invoices.find(
      (inv) =>
        String(inv.appointmentId) === String(aptId) ||
        (appt.invoiceId && String(inv.id) === String(appt.invoiceId))
    );
    if (matchedInvoice) {
      handleSelectInvoice(matchedInvoice.id, matchedInvoice, appt.date);
    } else {
      // Default CPT service line from appointment service
      const allServices = loadServices();
      const matchedService = allServices.find((s) => s.id === Number(appt.serviceId) || s.name.toLowerCase() === (appt.serviceName || "").toLowerCase());
      if (matchedService) {
        const cpt = isIN ? "" : matchedService.cptCode || "99213";
        const cptOpt = cpt ? getCPTCodeOption(cpt) : undefined;
        setLines([
          {
            id: "line-" + Date.now(),
            serviceDate: appt.date || new Date().toISOString().slice(0, 10),
            cptCode: cpt,
            description: cptOpt ? cptOpt.description : matchedService.name,
            modifier: "",
            diagnosisPointer: "A",
            units: 1,
            chargeAmount: Number(matchedService.price) || 120.0,
          },
        ]);
      }
    }
  };

  // Handler: Selecting an Invoice Against Appointment
  const handleSelectInvoice = (invoiceId: string, directInvObj?: any, overrideDate?: string) => {
    setSelectedInvoiceId(invoiceId);
    if (!invoiceId) return;

    const inv = directInvObj || invoices.find((i) => String(i.id) === String(invoiceId));
    if (!inv) return;

    if (inv.clientId && (!selectedClientId || selectedClientId !== inv.clientId)) {
      setSelectedClientId(inv.clientId);
      setPatientId(inv.clientId);
    }
    if (inv.clientName && !patientName) {
      setPatientName(inv.clientName);
    }

    // Sync line items into CPT service lines
    if (inv.lineItems && inv.lineItems.length > 0) {
      const allServices = loadServices();
      const sDate = overrideDate || serviceDate || inv.issueDate || inv.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10);
      const convertedLines: ClaimServiceLine[] = inv.lineItems.map((li: any, idx: number) => {
        const matchedService = allServices.find(
          (s) => s.name.toLowerCase() === (li.name || "").toLowerCase()
        );
        const cpt = isIN ? "" : matchedService?.cptCode || (li.name?.toLowerCase().includes("therapy") ? "90834" : li.name?.toLowerCase().includes("consult") ? "99213" : "99214");
        const cptOpt = cpt ? getCPTCodeOption(cpt) : undefined;
        return {
          id: "line-" + Date.now() + "-" + idx,
          serviceDate: sDate,
          cptCode: cpt,
          description: cptOpt ? cptOpt.description : (li.name || "Service Item"),
          modifier: "",
          diagnosisPointer: "A",
          units: Number(li.quantity) || 1,
          chargeAmount: Number(li.rate) || Number(li.amount) || 120.0,
        };
      });
      setLines(convertedLines);
    }
  };

  // Diagnosis handlers
  const handleDiagnosisCodeChange = (index: number, code: string) => {
    const updated = [...diagnoses];
    const icdOpt = getICDCodeItem(code, region);
    updated[index] = {
      ...updated[index],
      code,
      description: icdOpt ? icdOpt.shortDescription : updated[index].description || "Diagnosis specified",
    };
    setDiagnoses(updated);
  };

  const handleAddDiagnosis = () => {
    if (diagnoses.length >= 4) return;
    const pointers: ("A" | "B" | "C" | "D")[] = ["A", "B", "C", "D"];
    const nextPointer = pointers[diagnoses.length];
    setDiagnoses([...diagnoses, { pointer: nextPointer, code: "", description: "" }]);
  };

  const handleRemoveDiagnosis = (index: number) => {
    if (diagnoses.length <= 1) return;
    const filtered = diagnoses.filter((_, i) => i !== index);
    const pointers: ("A" | "B" | "C" | "D")[] = ["A", "B", "C", "D"];
    const reindexed = filtered.map((d, i) => ({ ...d, pointer: pointers[i] }));
    setDiagnoses(reindexed);
  };

  // Service line handlers
  const handleLineChange = (id: string, field: keyof ClaimServiceLine, val: any) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const updated = { ...line, [field]: val };
        if (field === "cptCode") {
          const cptOpt = getCPTCodeOption(val);
          if (cptOpt) {
            updated.description = cptOpt.description;
          }
        }
        return updated;
      })
    );
  };

  const handleAddLine = () => {
    setLines([
      ...lines,
      {
        id: "line-" + Date.now(),
        serviceDate: serviceDate,
        cptCode: "",
        description: "",
        modifier: "",
        diagnosisPointer: "A",
        units: 1,
        chargeAmount: 0,
      },
    ]);
  };

  const handleRemoveLine = (id: string) => {
    if (lines.length <= 1) return;
    setLines(lines.filter((l) => l.id !== id));
  };

  // Effect to populate form when editing an existing claim or creating with initial props
  useEffect(() => {
    if (!isOpen) return;

    setDocuments(claimToEdit?.claimDocuments || []);
    if (claimToEdit) {
      setPatientName(claimToEdit.patientName || "");
      setPatientId(claimToEdit.patientId || "CL-001");
      setSelectedClientId(claimToEdit.patientId || "");
      setPatientDob(claimToEdit.patientDob || "1992-04-15");
      setPatientGender(claimToEdit.patientGender || "Female");
      setPatientAddress(claimToEdit.patientAddress || "742 Evergreen Terr, Springfield, IL 62704");
      setPatientPhone(claimToEdit.patientPhone || "+1 (555) 123-4567");
      setRegion(claimToEdit.region ?? "US");
      setClaimType(claimToEdit.claimType ?? "Cashless");
      setPreauthRef(claimToEdit.preauthRef ?? "");
      setPackageName(claimToEdit.packageName ?? "");
      setSelectedPayerId(claimToEdit.payer?.id || POPULAR_PAYERS[0].id);
      setInsuredId(claimToEdit.insuredId || "");
      setGroupNumber(claimToEdit.groupNumber || "");
      setRenderingProviderName(claimToEdit.renderingProviderName || "Dr. Priya Sharma");
      setRenderingProviderNpi(claimToEdit.renderingProviderNpi || "1487920194");
      setBillingProviderName(claimToEdit.billingProviderName || "MantraCare Health Center LLC");
      setBillingProviderNpi(claimToEdit.billingProviderNpi || "1932840192");
      setBillingProviderTaxId(claimToEdit.billingProviderTaxId || "XX-XXX4912");
      setBillingProviderAddress(claimToEdit.billingProviderAddress || "100 Medical Center Way, Suite 400, Chicago, IL 60601");
      setPlaceOfService(claimToEdit.placeOfService || "11 - Office");
      setServiceDate(claimToEdit.serviceDate || new Date().toISOString().slice(0, 10));
      if (claimToEdit.diagnosisCodes && claimToEdit.diagnosisCodes.length > 0) {
        setDiagnoses(claimToEdit.diagnosisCodes);
      }
      if (claimToEdit.lines && claimToEdit.lines.length > 0) {
        setLines(claimToEdit.lines);
      }
      setSelectedAppointmentId(claimToEdit.appointmentId || "");
      setSelectedInvoiceId(claimToEdit.invoiceId || "");
    } else {
      if (initialClientId) {
        handleSelectClient(initialClientId);
      }
      if (initialAppointmentId) {
        handleSelectAppointment(initialAppointmentId);
      }
      if (initialInvoiceId) {
        handleSelectInvoice(initialInvoiceId);
      }
      if (initialPatientName) {
        setPatientName((prev) => prev || initialPatientName);
      }
      if (initialInsurance) {
        setRegion(initialInsurance.region);
        setSelectedPayerId(initialInsurance.payerId);
        setInsuredId(initialInsurance.policyNo);
      }
    }
  }, [isOpen, claimToEdit, initialClientId, initialAppointmentId, initialInvoiceId]);

  // Financial totals
  const totalCharge = lines.reduce((sum, line) => sum + (Number(line.chargeAmount) || 0) * (Number(line.units) || 1), 0);

  // Submit / Save
  const handleSave = (status: "Draft" | "Ready to Submit", autoOpenSubmit = false, raise = false) => {
    const selectedPayer = [...INDIA_PAYERS, ...POPULAR_PAYERS].find((p) => p.id === selectedPayerId) || POPULAR_PAYERS[0];

    if (claimToEdit) {
      const updatedClaim: Claim = {
        ...claimToEdit,
        patientId: patientId || claimToEdit.patientId,
        patientName: patientName.trim() || claimToEdit.patientName,
        patientDob,
        patientGender,
        patientAddress,
        patientPhone,
        insuredId: insuredId.trim() || claimToEdit.insuredId,
        groupNumber,
        payer: selectedPayer,
        region,
        claimType: region === "IN" ? claimType : undefined,
        workflowId: workflowLocked ? claimToEdit.workflowId : chosenWorkflow.id,
        // Moved to another workflow before raising: start at that workflow's first stage
        ...(!workflowLocked && claimToEdit.workflowId !== chosenWorkflow.id
          ? { currentStageId: isMantraWorkflow(chosenWorkflow) ? "draft" : undefined, statusLabel: isMantraWorkflow(chosenWorkflow) ? "Draft" : undefined }
          : {}),
        preauthRef: preauthRef.trim() || undefined,
        packageName: packageName.trim() || undefined,
        appointmentId: selectedAppointmentId || claimToEdit.appointmentId,
        appointmentTitle: selectedAppointment?.title || selectedAppointment?.serviceName || claimToEdit.appointmentTitle,
        invoiceId: selectedInvoiceId || claimToEdit.invoiceId,
        invoiceNumber: selectedInvoice?.invoiceNumber || selectedInvoice?.id || claimToEdit.invoiceNumber,
        scribeSessionId: scribeSessionMatch ? scribeSessionMatch.id : claimToEdit.scribeSessionId,
        renderingProviderName,
        renderingProviderNpi,
        billingProviderName,
        billingProviderNpi,
        billingProviderTaxId,
        billingProviderAddress,
        placeOfService,
        serviceDate,
        diagnosisCodes: diagnoses.filter((d) => d.code.trim().length > 0),
        lines: lines.map((l) => ({
          ...l,
          chargeAmount: Number(l.chargeAmount) || 0,
          units: Number(l.units) || 1,
        })),
        totalCharge,
        claimDocuments: documents,
        status: status,
        updatedAt: new Date().toISOString(),
      };

      if (!saveClaim(updatedClaim)) toast.warning("Storage full in this demo, file name only");
      const finalClaim = raise ? raiseClaim(updatedClaim) : updatedClaim;
      if (raise) toast.success("Claim raised to the claims team");
      onClaimCreated(finalClaim, autoOpenSubmit);
      onClose();
      return;
    }

    const newClaim: Claim = {
      id: "clm-" + Date.now(),
      claimNumber: generateClaimNumber(),
      patientId: patientId || "CL-001",
      patientName: patientName.trim() || "Patient",
      patientDob,
      patientGender,
      patientAddress,
      patientPhone,
      insuredId: insuredId.trim() || "INS-000000",
      groupNumber,
      payer: selectedPayer,
      region,
      claimType: region === "IN" ? claimType : undefined,
      workflowId: chosenWorkflow.id,
      ...(isMantraWorkflow(chosenWorkflow) ? { currentStageId: "draft", statusLabel: "Draft" } : {}),
      preauthRef: preauthRef.trim() || undefined,
      packageName: packageName.trim() || undefined,
      appointmentId: selectedAppointmentId || undefined,
      appointmentTitle: selectedAppointment?.title || selectedAppointment?.serviceName || undefined,
      invoiceId: selectedInvoiceId || undefined,
      invoiceNumber: selectedInvoice?.invoiceNumber || selectedInvoice?.id || undefined,
      scribeSessionId: scribeSessionMatch ? scribeSessionMatch.id : undefined,
      renderingProviderName,
      renderingProviderNpi,
      billingProviderName,
      billingProviderNpi,
      billingProviderTaxId,
      billingProviderAddress,
      placeOfService,
      serviceDate,
      diagnosisCodes: diagnoses.filter((d) => d.code.trim().length > 0),
      lines: lines.map((l) => ({
        ...l,
        chargeAmount: Number(l.chargeAmount) || 0,
        units: Number(l.units) || 1,
      })),
      totalCharge,
      amountPaid: 0,
      claimDocuments: documents,
      status: status,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (!saveClaim(newClaim)) toast.warning("Storage full in this demo, file name only");
    const finalClaim = raise ? raiseClaim(newClaim) : newClaim;
    if (raise) toast.success("Claim raised to the claims team");
    onClaimCreated(finalClaim, autoOpenSubmit);
    onClose();
  };

  // Live readiness from the current form values
  const readiness = claimReadiness({
    patientName,
    patientDob,
    insuredId,
    payer: [...INDIA_PAYERS, ...POPULAR_PAYERS].find((p) => p.id === selectedPayerId),
    region,
    preauthRef,
    appointmentId: selectedAppointmentId || claimToEdit?.appointmentId,
    invoiceId: selectedInvoiceId || claimToEdit?.invoiceId,
    diagnosisCodes: diagnoses,
    lines,
    renderingProviderName,
    scribeSessionId: scribeSessionMatch?.id || claimToEdit?.scribeSessionId,
    claimType: isINType(region, claimType),
    packageName,
    appointmentTitle: selectedAppointment?.title || selectedAppointment?.serviceName || claimToEdit?.appointmentTitle,
    groupNumber,
    patientGender,
    patientAddress,
    placeOfService,
    claimDocuments: documents,
  });

  if (!isOpen) return null;

  const inPatient = /^21|inpatient|in-patient/i.test(placeOfService);
  const isIN = region === "IN";
  const cur = isIN ? "₹" : "$";
  const fmt = (n: number) => cur + (Number(n) || 0).toLocaleString(isIN ? "en-IN" : "en-US");
  const payers = isIN ? INDIA_PAYERS : POPULAR_PAYERS;
  const payer = payers.find((p) => p.id === selectedPayerId) || payers[0];
  const input = "w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm text-fg placeholder:text-fg-subtle focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/10";

  return (
    <div className="fixed inset-0 z-[1000] flex justify-end bg-emphasis/40 animate-in fade-in duration-200">
      <div className="flex h-full w-[min(1240px,95vw)] flex-col bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-8 py-4">
          <div>
            <h3 className="text-lg font-semibold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
              {claimToEdit ? `Edit claim ${claimToEdit.claimNumber}` : "New insurance claim"}
            </h3>
            <p className="text-sm text-fg-muted">Pick a visit to auto-fill.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="inline-flex rounded-lg bg-surface-muted p-0.5 text-xs font-medium" role="tablist" aria-label="Region">
              {(["IN", "US"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={region === r}
                  onClick={() => changeRegion(r)}
                  className={"rounded-md px-3 py-1.5 transition-colors cursor-pointer " + (region === r ? "bg-surface text-fg shadow-sm" : "text-fg-muted hover:text-fg-soft")}
                >
                  {r === "IN" ? "India · ₹" : "US · $"}
                </button>
              ))}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-fg-subtle hover:bg-surface-muted hover:text-fg-secondary cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Form */}
          <div className="flex-1 overflow-y-auto px-8 py-7">
            <div className="mx-auto max-w-3xl space-y-9">
              <Section n={1} title="Visit">
                <div className="grid grid-cols-3 gap-4">
                  <Field label="Client">
                    <select value={selectedClientId} onChange={(e) => handleSelectClient(e.target.value)} className={input}>
                      <option value="">Choose client</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>{c.name} ({c.id || c.phone || "Client"})</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Visit">
                    <select value={selectedAppointmentId} onChange={(e) => handleSelectAppointment(e.target.value)} className={input}>
                      <option value="">Choose visit</option>
                      {availableAppointments.map((apt) => (
                        <option key={apt.id} value={apt.id}>{apt.title || apt.serviceName || apt.notes || "Visit"} · {apt.date}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Invoice">
                    <select value={selectedInvoiceId} onChange={(e) => handleSelectInvoice(e.target.value)} className={input}>
                      <option value="">No invoice</option>
                      {availableInvoices.map(({ invoice: inv, isDirectAppointmentMatch }) => (
                        <option key={inv.id} value={inv.id}>{isDirectAppointmentMatch ? "This visit: " : ""}{inv.invoiceNumber || inv.id} · {fmt(Number(inv.total))}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                {(scribeSessionMatch || selectedInvoice) && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
                    {scribeSessionMatch && <span className="inline-flex items-center gap-1 text-accent-purple-fg-700"><Sparkles className="h-3.5 w-3.5" /> AI scribe note attached</span>}
                    {selectedInvoice && <span className="inline-flex items-center gap-1 text-success-fg-700"><Receipt className="h-3.5 w-3.5" /> {selectedInvoice.lineItems?.length || 0} invoice lines copied</span>}
                  </p>
                )}
              </Section>

              <Section n={2} title="Patient and cover">
                <div className="grid grid-cols-3 gap-4">
                  <Field label="Patient name"><input value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="Full name" className={input} /></Field>
                  <Field label="Date of birth"><input type="date" value={patientDob} onChange={(e) => setPatientDob(e.target.value)} className={input} /></Field>
                  <Field label="Phone"><input value={patientPhone} onChange={(e) => setPatientPhone(e.target.value)} className={input} /></Field>
                  <Field label={isIN ? "Insurer / TPA" : "Insurance carrier"}>
                    <select value={payer.id} onChange={(e) => setSelectedPayerId(e.target.value)} className={input}>
                      {payers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </Field>
                  <Field label={isIN ? "Policy / card number" : "Member ID"}>
                    <input value={insuredId} onChange={(e) => setInsuredId(e.target.value)} placeholder={isIN ? "e.g. SH-219922" : "e.g. BCBS-9842100"} className={input} />
                  </Field>
                  {isIN ? (
                    <Field label="Claim type">
                      <select value={claimType} onChange={(e) => setClaimType(e.target.value as any)} className={input}>
                        <option value="Cashless">Cashless</option>
                        <option value="Reimbursement">Reimbursement</option>
                      </select>
                    </Field>
                  ) : (
                    <Field label="Group number"><input value={groupNumber} onChange={(e) => setGroupNumber(e.target.value)} placeholder="Optional" className={input} /></Field>
                  )}
                  <div className="col-span-3">
                    <p className="mb-1.5 text-xs font-medium text-fg-tertiary">Handled by</p>
                    <div className="grid grid-cols-2 gap-3" data-testid="handled-by">
                      {([
                        { id: "mantra", title: "Mantra", sub: "We handle it end to end" },
                        { id: "self", title: "Me", sub: "I handle it, with paid shortcuts" },
                      ] as const).map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          disabled={workflowLocked}
                          onClick={() => setHandledBy(o.id)}
                          aria-pressed={handledBy === o.id}
                          className={"rounded-xl border p-3 text-left transition-colors " + (handledBy === o.id ? "border-brand bg-primary-50/50" : "border-line bg-surface hover:bg-surface-subtle") + (workflowLocked ? " opacity-60 cursor-not-allowed" : " cursor-pointer")}
                        >
                          <span className="block text-sm font-semibold text-fg">{o.title}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-fg-muted">{o.sub}</span>
                        </button>
                      ))}
                    </div>
                    {workflowLocked && <p className="mt-1.5 text-xs text-fg-subtle">Locked once raised.</p>}
                  </div>
                  {isIN && claimType === "Cashless" && (
                    <Field label="Pre-auth reference"><input value={preauthRef} onChange={(e) => setPreauthRef(e.target.value)} placeholder="If the insurer has approved one" className={input} /></Field>
                  )}
                </div>
              </Section>

              <Section n={3} title={isIN ? "Diagnosis (ICD-10)" : "Diagnosis (ICD-10-CM)"}>
                <div className="space-y-2">
                  {diagnoses.map((diag, index) => (
                    <div key={diag.pointer} className="flex items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-muted text-xs font-semibold text-fg-tertiary">{diag.pointer}</span>
                      <div className="w-48 shrink-0">
                        <ICDCodeInput region={region} value={diag.code} onChange={(code) => handleDiagnosisCodeChange(index, code)} placeholder={isIN ? "e.g. H25.1" : "e.g. H25.11"} />
                      </div>
                      <input
                        value={diag.description}
                        onChange={(e) => { const u = [...diagnoses]; u[index].description = e.target.value; setDiagnoses(u); }}
                        placeholder="Description"
                        className={input}
                      />
                      {diagnoses.length > 1 && (
                        <button type="button" onClick={() => handleRemoveDiagnosis(index)} aria-label="Remove diagnosis" className="rounded-lg p-2 text-fg-subtle hover:bg-danger-50 hover:text-danger-fg-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                      )}
                    </div>
                  ))}
                  {diagnoses.length < 4 && (
                    <button type="button" onClick={handleAddDiagnosis} className="inline-flex items-center gap-1 text-sm font-medium text-brand-fg hover:underline cursor-pointer"><Plus className="h-4 w-4" /> Add diagnosis</button>
                  )}
                </div>
              </Section>

              <Section n={4} title={isIN ? "Treatment and charges" : "Services and charges"}>
                {isIN && (
                  <div className="mb-4 max-w-md">
                    <Field label="Package / procedure">
                      <input list="in-procedures" value={packageName} onChange={(e) => setPackageName(e.target.value)} placeholder="e.g. Cataract surgery (phaco + IOL)" className={input} />
                    </Field>
                  </div>
                )}
                {isIN && (
                  <datalist id="in-procedures">
                    {INDIA_PROCEDURES.map((p) => <option key={p.name} value={p.name}>{p.category}</option>)}
                  </datalist>
                )}
                <div className="overflow-hidden rounded-xl border border-line">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-subtle text-left text-xs text-fg-muted">
                      <tr>
                        <th className="px-3 py-2 font-medium">{isIN ? "Package code" : "CPT code"}</th>
                        <th className="px-3 py-2 font-medium">Description</th>
                        <th className="w-20 px-3 py-2 font-medium">Qty</th>
                        <th className="w-32 px-3 py-2 text-right font-medium">{isIN ? "Rate (₹)" : "Charge ($)"}</th>
                        <th className="w-10" />
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((line) => (
                        <tr key={line.id} className="border-t border-line-subtle align-middle">
                          <td className="w-44 px-3 py-2">
                            {isIN ? (
                              <input value={line.cptCode} onChange={(e) => handleLineChange(line.id, "cptCode", e.target.value)} placeholder="Insurer code (optional)" className={input} />
                            ) : (
                              <CPTCodeInput value={line.cptCode} onChange={(code) => handleLineChange(line.id, "cptCode", code)} placeholder="e.g. 99213" />
                            )}
                          </td>
                          <td className="px-3 py-2"><input list={isIN ? "in-procedures" : undefined} value={line.description} onChange={(e) => handleLineChange(line.id, "description", e.target.value)} placeholder={isIN ? "Procedure or item" : "Service"} className={input} /></td>
                          <td className="px-3 py-2"><input type="number" min="1" value={line.units} onChange={(e) => handleLineChange(line.id, "units", parseInt(e.target.value) || 1)} className={input} /></td>
                          <td className="px-3 py-2"><input type="number" value={line.chargeAmount} onChange={(e) => handleLineChange(line.id, "chargeAmount", parseFloat(e.target.value) || 0)} className={input + " text-right"} /></td>
                          <td className="px-2">
                            {lines.length > 1 && <button type="button" onClick={() => handleRemoveLine(line.id)} aria-label="Remove line" className="rounded-lg p-2 text-fg-subtle hover:bg-danger-50 hover:text-danger-fg-600 cursor-pointer"><Trash2 className="h-4 w-4" /></button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="flex items-center justify-between border-t border-line-subtle bg-surface-subtle px-3 py-2">
                    <button type="button" onClick={handleAddLine} className="inline-flex items-center gap-1 text-sm font-medium text-brand-fg hover:underline cursor-pointer"><Plus className="h-4 w-4" /> Add line</button>
                    <span className="text-sm text-fg-muted">Total <strong className="ml-1 text-base text-fg">{fmt(totalCharge)}</strong></span>
                  </div>
                </div>
              </Section>

              <Section n={5} title="Doctor and hospital">
                <div className="grid grid-cols-3 gap-4">
                  <Field label="Treating doctor"><input value={renderingProviderName} onChange={(e) => setRenderingProviderName(e.target.value)} className={input} /></Field>
                  <Field label={isIN ? "Hospital" : "Billing provider"}><input value={billingProviderName} onChange={(e) => setBillingProviderName(e.target.value)} className={input} /></Field>
                  {isIN ? (
                    <Field label="Hospital registration no."><input value={billingProviderTaxId} onChange={(e) => setBillingProviderTaxId(e.target.value)} placeholder="Optional" className={input} /></Field>
                  ) : (
                    <>
                      <Field label="Rendering NPI"><input value={renderingProviderNpi} onChange={(e) => setRenderingProviderNpi(e.target.value)} className={input + " font-mono"} /></Field>
                      <Field label="Billing NPI"><input value={billingProviderNpi} onChange={(e) => setBillingProviderNpi(e.target.value)} className={input + " font-mono"} /></Field>
                      <Field label="Place of service">
                        <select value={placeOfService} onChange={(e) => setPlaceOfService(e.target.value)} className={input}>
                          <option>11 - Office</option><option>02 - Telehealth</option><option>22 - Outpatient Hospital</option><option>12 - Home</option>
                        </select>
                      </Field>
                    </>
                  )}
                </div>
              </Section>

              <Section n={6} title="Documents">
                <ClaimDocSlots docs={documents} onChange={setDocuments} region={region} claimType={claimType} inPatient={inPatient} serviceText={claimServiceText({ packageName, lines, appointmentTitle: selectedAppointment?.title || selectedAppointment?.serviceName || claimToEdit?.appointmentTitle })} invoiceId={selectedInvoiceId || claimToEdit?.invoiceId} scribeSessionId={scribeSessionMatch?.id || claimToEdit?.scribeSessionId} />
              </Section>
            </div>
          </div>

          {/* Summary rail */}
          <aside className="flex w-[360px] shrink-0 flex-col border-l border-line bg-surface-subtle/70" data-testid="claim-readiness">
            <div className="flex-1 overflow-y-auto p-6">
              <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">Claim</p>
              <p className="mt-1 text-3xl font-semibold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{fmt(totalCharge)}</p>
              <p className="mt-1 text-sm text-fg-tertiary">{patientName || "No patient yet"}</p>
              <p className="text-xs text-fg-muted">{payer.name}{insuredId ? ` · ${insuredId}` : ""}</p>

              <div className="mt-6 flex items-center justify-between">
                <p className="text-sm font-semibold text-fg">Checklist</p>
                <p className="text-sm text-fg-muted">{readiness.done} of {readiness.total}</p>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-surface-strong">
                <div className="h-1.5 rounded-full bg-success-500 transition-all" style={{ width: `${(readiness.done / readiness.total) * 100}%` }} />
              </div>
              <ul className="mt-4 space-y-2">
                {readiness.items.map((i) => (
                  <li key={i.key} className="flex items-start gap-2 text-sm">
                    {i.ok ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-success-fg-600" /> : <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-warning-400" />}
                    <span className={i.ok ? "text-fg-secondary" : "text-fg"}>
                      {i.label}
                      {!i.ok && i.hint && <span className="block text-xs text-fg-muted">{i.hint}</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-xs text-fg-subtle">Missing items? Mantra will ask.</p>
            </div>

            <div className="space-y-2 border-t border-line bg-surface p-5">
              {handledBy === "mantra" ? (
                <button
                  type="button"
                  onClick={() => handleSave("Ready to Submit", false, true)}
                  className="h-11 w-full rounded-lg bg-brand text-sm font-semibold text-fg-on-emphasis hover:bg-primary-800-alt3 cursor-pointer"
                >
                  Raise to Mantra
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSave("Draft", false)}
                  className="h-11 w-full rounded-lg bg-brand text-sm font-semibold text-fg-on-emphasis hover:bg-primary-800-alt3 cursor-pointer"
                >
                  Create claim
                </button>
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => handleSave("Draft", false)} className="h-10 flex-1 rounded-lg border border-line text-sm font-medium text-fg-secondary hover:bg-surface-subtle cursor-pointer">Save draft</button>
                <button type="button" onClick={onClose} className="h-10 flex-1 rounded-lg border border-line text-sm font-medium text-fg-secondary hover:bg-surface-subtle cursor-pointer">Cancel</button>
              </div>
              {!isIN && (
                <button type="button" onClick={() => handleSave("Ready to Submit", true)} className="w-full pt-1 text-center text-xs font-medium text-fg-muted hover:text-fg-soft hover:underline cursor-pointer">
                  Or submit it yourself (837P / CMS-1500)
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

const isINType = (region: "IN" | "US", t: "Cashless" | "Reimbursement") => (region === "IN" ? t : undefined);

function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4 flex items-baseline gap-3">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emphasis text-xs font-semibold text-fg-on-emphasis">{n}</span>
        <h4 className="text-base font-semibold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{title}</h4>
        {hint && <span className="text-xs text-fg-muted">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-fg-tertiary">{label}</span>
      {children}
    </label>
  );
}
