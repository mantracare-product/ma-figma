import { beforeEach, describe, expect, it } from "vitest";
import {
  ABDM_RECORD_TYPES,
  buildTemplateOptions,
  createEmptyRecordMapping,
  evaluateDocumentAbhaEligibility,
  findOwnerRecordType,
  getAbdmAppointmentWorkflows,
  getAbdmRecordTypeMapping,
  getCategoryMappingSuggestions,
  pruneDeletedTemplates,
  resolveMappedAbdmRecordType,
  saveAbdmAppointmentWorkflows,
  saveAbdmRecordTypeMapping,
} from "../recordTypesMapping";
import { isAbdmOn } from "../index";

describe("ABDM Records shared to ABHA mapping", () => {
  beforeEach(() => {
    if (typeof window !== "undefined") {
      window.localStorage.clear();
    }
  });

  it("defines all 8 ABDM record types and starts empty", () => {
    expect(ABDM_RECORD_TYPES).toEqual([
      "Prescription",
      "OP consultation",
      "Diagnostic report",
      "Discharge summary",
      "Immunization record",
      "Health document",
      "Wellness record",
      "Invoice",
    ]);
    const empty = createEmptyRecordMapping();
    for (const rt of ABDM_RECORD_TYPES) {
      expect(empty[rt]).toEqual([]);
    }
    expect(getAbdmRecordTypeMapping("org-test")).toEqual(empty);
  });

  it("groups templates into Documents and Forms and enforces single-row ownership", () => {
    const options = buildTemplateOptions(
      [
        { id: "tpl-rx", name: "Eye Prescription", category: "Prescription" },
        { id: "tpl-inv", name: "Clinic Invoice", category: "Invoices" },
      ],
      [{ id: 10, name: "OP Intake Form", category: "Session Notes" }]
    );
    expect(options.map((o) => o.group)).toEqual(["Documents", "Documents", "Forms"]);

    const saved = saveAbdmRecordTypeMapping("org-test", {
      ...createEmptyRecordMapping(),
      Prescription: ["doc:tpl-rx"],
      Invoice: ["doc:tpl-rx", "doc:tpl-inv"],
    });

    // doc:tpl-rx can only be in one row (Prescription), so it is stripped from Invoice
    expect(saved.Prescription).toEqual(["doc:tpl-rx"]);
    expect(saved.Invoice).toEqual(["doc:tpl-inv"]);
    expect(findOwnerRecordType(saved, "doc:tpl-rx")).toBe("Prescription");
    expect(findOwnerRecordType(saved, "doc:tpl-inv")).toBe("Invoice");
  });

  it("suggests matches from template categories without auto-applying", () => {
    const orgId = "org-suggest-test";
    const options = buildTemplateOptions(
      [
        { id: "tpl-rx", name: "Eye Prescription", category: "Prescription" },
        { id: "tpl-inv", name: "Billing Invoice", category: "Invoices" },
        { id: "tpl-note", name: "Consult Note", category: "Session Notes" },
        { id: "tpl-gen", name: "Consent", category: "Consent forms" },
      ],
      []
    );

    const empty = createEmptyRecordMapping();
    const suggestions = getCategoryMappingSuggestions(options, empty);
    expect(suggestions).toEqual([
      {
        recordType: "Prescription",
        templateKey: "doc:tpl-rx",
        templateName: "Eye Prescription",
        group: "Documents",
        category: "Prescription",
      },
      {
        recordType: "Invoice",
        templateKey: "doc:tpl-inv",
        templateName: "Billing Invoice",
        group: "Documents",
        category: "Invoices",
      },
      {
        recordType: "OP consultation",
        templateKey: "doc:tpl-note",
        templateName: "Consult Note",
        group: "Documents",
        category: "Session Notes",
      },
    ]);

    // Mapping remains empty until admin accepts
    expect(getAbdmRecordTypeMapping(orgId)).toEqual(empty);

    // Accepting one removes it from future suggestions
    const afterAccept = { ...empty, Prescription: ["doc:tpl-rx"] };
    expect(getCategoryMappingSuggestions(options, afterAccept).map((s) => s.templateKey)).toEqual([
      "doc:tpl-inv",
      "doc:tpl-note",
    ]);
  });

  it("prunes deleted templates from the mapping", () => {
    const initial = {
      ...createEmptyRecordMapping(),
      Prescription: ["doc:tpl-rx", "doc:tpl-deleted"],
      "OP consultation": ["form:999"],
    };
    const validKeys = new Set(["doc:tpl-rx"]);
    const { mapping, removedCount } = pruneDeletedTemplates(initial, validKeys);
    expect(removedCount).toBe(2);
    expect(mapping.Prescription).toEqual(["doc:tpl-rx"]);
    expect(mapping["OP consultation"]).toEqual([]);
  });

  it("only shows section when ABDM is enabled and org is in India", () => {
    const shouldShowRecordsSection = (enabled: boolean, country: string) =>
      isAbdmOn(country, { allowedByPlatform: true, enabled, environment: "sandbox" }) &&
      /^(india|in)$/i.test(country.trim());

    expect(shouldShowRecordsSection(true, "India")).toBe(true);
    expect(shouldShowRecordsSection(false, "India")).toBe(false);
    expect(shouldShowRecordsSection(true, "United States")).toBe(false);
  });

  it("resolves mapped ABDM record type for staff documents/forms and leaves unmapped undefined", () => {
    saveAbdmRecordTypeMapping("org-test", {
      ...createEmptyRecordMapping(),
      Prescription: ["doc:tpl-rx"],
      "OP consultation": ["form:10"],
    });

    expect(resolveMappedAbdmRecordType("org-test", "doc:tpl-rx")).toBe("Prescription");
    expect(resolveMappedAbdmRecordType("org-test", "form:10")).toBe("OP consultation");
    expect(resolveMappedAbdmRecordType("org-test", "doc:unmapped")).toBeUndefined();
  });

  it("defaults appointment workflows to empty and evaluates document eligibility by appointment workflow + template mapping", () => {
    const orgId = "org-elig-test";
    expect(getAbdmAppointmentWorkflows(orgId)).toEqual([]);

    saveAbdmRecordTypeMapping(orgId, {
      ...createEmptyRecordMapping(),
      Prescription: ["doc:tpl-rx"],
    });

    // 1. No appointment -> ineligible ("no_appointment")
    expect(
      evaluateDocumentAbhaEligibility({
        orgId,
        templateKey: "doc:tpl-rx",
        hasAppointment: false,
      })
    ).toEqual({ eligible: false, reason: "no_appointment" });

    // 2. Appointment exists, but its workflow is not selected -> ineligible ("workflow_not_selected")
    expect(
      evaluateDocumentAbhaEligibility({
        orgId,
        templateKey: "doc:tpl-rx",
        hasAppointment: true,
        appointmentProcessId: "proc-appt-opd",
      })
    ).toEqual({ eligible: false, reason: "workflow_not_selected" });

    // 3. Select the appointment workflow, but use unmapped template -> ineligible ("template_not_mapped")
    saveAbdmAppointmentWorkflows(orgId, ["proc-appt-opd"]);
    expect(
      evaluateDocumentAbhaEligibility({
        orgId,
        templateKey: "doc:tpl-unmapped",
        hasAppointment: true,
        appointmentProcessId: "proc-appt-opd",
      })
    ).toEqual({ eligible: false, reason: "template_not_mapped" });

    // 4. Both appointment workflow selected AND template mapped -> eligible
    expect(
      evaluateDocumentAbhaEligibility({
        orgId,
        templateKey: "doc:tpl-rx",
        hasAppointment: true,
        appointmentProcessId: "proc-appt-opd",
      })
    ).toEqual({ eligible: true, abdmRecordType: "Prescription" });
  });
});
