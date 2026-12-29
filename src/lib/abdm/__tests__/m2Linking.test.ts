import { beforeEach, describe, expect, it } from "vitest";
import {
  canChangeEncounterAppointment,
  formatOpdVisitName,
  getAbhaVisitForAppointment,
  linkDocumentToAbha,
  resolveAppointmentForScan,
  saveAbhaVisits,
} from "../m2Linking";
import {
  createEmptyRecordMapping,
  saveAbdmAppointmentWorkflows,
  saveAbdmRecordTypeMapping,
} from "../recordTypesMapping";

describe("ABDM M2 Scan & Appointment", () => {
  it("attaches 1 appointment, narrows multiple by department/doctor or marks ambiguous, and creates walk-in for 0", () => {
    expect(
      resolveAppointmentForScan({
        patientId: "CL-1",
        date: "2026-12-29",
        location: "Delhi",
        appointments: [],
      })
    ).toEqual({ action: "create_walk_in" });

    expect(
      resolveAppointmentForScan({
        patientId: "CL-1",
        date: "2026-12-29",
        location: "Delhi",
        appointments: [{ id: "APT-1", clientId: "CL-1", date: "2026-12-29", location: "Delhi" }],
      })
    ).toEqual({ action: "attach", appointmentId: "APT-1" });

    expect(
      resolveAppointmentForScan({
        patientId: "CL-1",
        date: "2026-12-29",
        location: "Delhi",
        counterDepartment: "Ophthalmology",
        appointments: [
          { id: "APT-1", clientId: "CL-1", date: "2026-12-29", location: "Delhi", department: "Ophthalmology" },
          { id: "APT-2", clientId: "CL-1", date: "2026-12-29", location: "Delhi", department: "Dental" },
        ],
      })
    ).toEqual({ action: "attach", appointmentId: "APT-1" });

    expect(
      resolveAppointmentForScan({
        patientId: "CL-1",
        date: "2026-12-29",
        location: "Delhi",
        appointments: [
          { id: "APT-1", clientId: "CL-1", date: "2026-12-29", location: "Delhi" },
          { id: "APT-2", clientId: "CL-1", date: "2026-12-29", location: "Delhi" },
        ],
      })
    ).toEqual({ action: "ambiguous", candidateIds: ["APT-1", "APT-2"] });
  });

  it("blocks changing encounter appointment across patients or after ABHA linking", () => {
    expect(
      canChangeEncounterAppointment({
        encounterClientId: "CL-1",
        targetAppointmentClientId: "CL-2",
      }).allowed
    ).toBe(false);

    expect(
      canChangeEncounterAppointment({
        encounterClientId: "CL-1",
        currentAppointmentId: "APT-1",
        targetAppointmentClientId: "CL-1",
        isCurrentAppointmentLinkedToAbha: true,
      }).allowed
    ).toBe(false);

    expect(
      canChangeEncounterAppointment({
        encounterClientId: "CL-1",
        currentAppointmentId: "APT-1",
        targetAppointmentClientId: "CL-1",
        isCurrentAppointmentLinkedToAbha: false,
      }).allowed
    ).toBe(true);
  });
});

describe("ABDM M2 Eligibility & Linking", () => {
  const orgId = "org-m2-test";

  beforeEach(() => {
    saveAbhaVisits([]);
    saveAbdmAppointmentWorkflows(orgId, ["wf-opd"]);
    saveAbdmRecordTypeMapping(orgId, {
      ...createEmptyRecordMapping(),
      Prescription: ["doc:tpl-rx"],
      "OP consultation": ["form:10"],
    });
  });

  it("formats non-clinical OPD visit name", () => {
    expect(formatOpdVisitName("2026-12-29", "10:30")).toBe("OPD visit, 2026-12-29, 10:30");
  });

  it("never links patient-filled forms and handles ineligible reasons", () => {
    expect(
      linkDocumentToAbha({
        orgId,
        documentId: "sub-1",
        patientId: "CL-1",
        hasAppointment: true,
        appointmentId: "APT-1",
        appointmentProcessId: "wf-opd",
        templateKey: "form:10",
        isPatientFilledForm: true,
        patientAbhaAddress: "asha@abdm",
      })
    ).toMatchObject({ abdmLinkStatus: "not_eligible", abdmEligible: false });

    expect(
      linkDocumentToAbha({
        orgId,
        documentId: "d1",
        patientId: "CL-1",
        hasAppointment: false,
        templateKey: "doc:tpl-rx",
        patientAbhaAddress: "asha@abdm",
      })
    ).toMatchObject({ abdmLinkStatus: "not_eligible", abdmIneligibleReason: "no_appointment" });

    expect(
      linkDocumentToAbha({
        orgId,
        documentId: "d2",
        patientId: "CL-1",
        hasAppointment: true,
        appointmentId: "APT-1",
        appointmentProcessId: "wf-other",
        templateKey: "doc:tpl-rx",
        patientAbhaAddress: "asha@abdm",
      })
    ).toMatchObject({ abdmLinkStatus: "not_eligible", abdmIneligibleReason: "workflow_not_selected" });

    expect(
      linkDocumentToAbha({
        orgId,
        documentId: "d3",
        patientId: "CL-1",
        hasAppointment: true,
        appointmentId: "APT-1",
        appointmentProcessId: "wf-opd",
        templateKey: "doc:unmapped",
        patientAbhaAddress: "asha@abdm",
      })
    ).toMatchObject({ abdmLinkStatus: "not_eligible", abdmIneligibleReason: "template_not_mapped" });
  });

  it("returns sms_sent when no ABHA address but has mobile, and not_eligible when neither", () => {
    expect(
      linkDocumentToAbha({
        orgId,
        documentId: "d4",
        patientId: "CL-1",
        hasAppointment: true,
        appointmentId: "APT-1",
        appointmentProcessId: "wf-opd",
        templateKey: "doc:tpl-rx",
        patientMobile: "9876543210",
      })
    ).toMatchObject({ abdmLinkStatus: "sms_sent", abdmEligible: true });

    expect(
      linkDocumentToAbha({
        orgId,
        documentId: "d5",
        patientId: "CL-1",
        hasAppointment: true,
        appointmentId: "APT-1",
        appointmentProcessId: "wf-opd",
        templateKey: "doc:tpl-rx",
      })
    ).toMatchObject({ abdmLinkStatus: "not_eligible", abdmIneligibleReason: "no_abha_or_mobile" });
  });

  it("links first eligible doc to one ABHA visit and sends record update on later docs, supporting sim modes", () => {
    const first = linkDocumentToAbha({
      orgId,
      documentId: "doc-1",
      patientId: "CL-1",
      hasAppointment: true,
      appointmentId: "APT-10",
      appointmentDate: "2026-12-29",
      appointmentTime: "11:00",
      appointmentProcessId: "wf-opd",
      templateKey: "doc:tpl-rx",
      patientAbhaAddress: "asha@abdm",
      simMode: "success",
      nowIso: "2026-12-29T11:00:00Z",
    });
    expect(first).toMatchObject({
      abdmLinkStatus: "linked",
      abdmRecordUpdate: false,
      abdmVisitName: "OPD visit, 2026-12-29, 11:00",
    });

    const second = linkDocumentToAbha({
      orgId,
      documentId: "doc-2",
      patientId: "CL-1",
      hasAppointment: true,
      appointmentId: "APT-10",
      appointmentProcessId: "wf-opd",
      isUpload: true,
      uploadLinkWithAbha: true,
      uploadAbhaCategory: "Diagnostic report",
      patientAbhaAddress: "asha@abdm",
      simMode: "success",
    });
    expect(second).toMatchObject({
      abdmLinkStatus: "linked",
      abdmRecordUpdate: true,
      abdmRecordType: "Diagnostic report",
    });
    expect(getAbhaVisitForAppointment("APT-10")?.linkedRecordIds).toEqual(["doc-1", "doc-2"]);

    expect(
      linkDocumentToAbha({
        orgId,
        documentId: "doc-3",
        patientId: "CL-1",
        hasAppointment: true,
        appointmentId: "APT-11",
        appointmentProcessId: "wf-opd",
        templateKey: "doc:tpl-rx",
        patientAbhaAddress: "asha@abdm",
        simMode: "failure",
      })
    ).toMatchObject({ abdmLinkStatus: "failed" });

    expect(
      linkDocumentToAbha({
        orgId,
        documentId: "doc-4",
        patientId: "CL-1",
        hasAppointment: true,
        appointmentId: "APT-12",
        appointmentProcessId: "wf-opd",
        templateKey: "doc:tpl-rx",
        patientAbhaAddress: "asha@abdm",
        simMode: "no_confirmation",
      })
    ).toMatchObject({ abdmLinkStatus: "waiting" });
  });
});
