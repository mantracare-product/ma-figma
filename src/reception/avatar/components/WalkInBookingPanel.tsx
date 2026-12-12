/**
 * WalkInBookingPanel.tsx
 * Path: src/reception/avatar/components/WalkInBookingPanel.tsx
 *
 * Full Touch Flow for Walk-in Patient Registration & Booking (Flow B):
 * 1. Phone number keypad + OTP verification (1234)
 * 2. Patient intake form (Name, Age, Gender, Reason for visit)
 * 3. Service / Department selection + Doctor picker ("Next Available" by default)
 * 4. Client creation in MantraAssist + immediate queue placement
 * 5. Token issuance and station / room guidance
 */

import React, { useState, useEffect } from 'react';
import {
  Phone,
  KeyRound,
  UserCheck,
  Stethoscope,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Clock,
  MapPin,
  Sparkles,
  AlertCircle,
  MessageSquare,
  RefreshCw,
  User,
  Heart,
  Pill,
  Smile,
  ShieldCheck,
} from 'lucide-react';
import { getMaClient } from '../../lib/api/maClient';
import { findRoomForAppointment } from '../../../lib/roomsStore';
import type {
  PatientSummary,
  ServiceItem,
  ProviderItem,
  QueueTicket,
} from '../../types/reception';

export type WalkInStep =
  | 'PHONE_INPUT'
  | 'OTP_VERIFY'
  | 'PATIENT_DETAILS'
  | 'SERVICE_SELECT'
  | 'TOKEN_ISSUED';

interface WalkInBookingPanelProps {
  onStepChange: (step: WalkInStep, speechPrompt: string) => void;
  onFinish: () => void;
  onActivity: () => void;
}

export const WalkInBookingPanel: React.FC<WalkInBookingPanelProps> = ({
  onStepChange,
  onFinish,
  onActivity,
}) => {
  const maClient = getMaClient();

  const [currentStep, setCurrentStep] = useState<WalkInStep>('PHONE_INPUT');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [otp, setOtp] = useState<string>('');
  const [sessionToken, setSessionToken] = useState<string>('');

  // Patient Details
  const [patientName, setPatientName] = useState<string>('');
  const [patientAge, setPatientAge] = useState<number>(32);
  const [patientGender, setPatientGender] = useState<string>('Female');
  const [visitReason, setVisitReason] = useState<string>('General Consultation');
  const [existingPatient, setExistingPatient] = useState<PatientSummary | null>(null);

  // Services & Providers
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('srv_consult');
  const [providers, setProviders] = useState<ProviderItem[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('next_available');

  const [issuedTicket, setIssuedTicket] = useState<QueueTicket | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notificationSent, setNotificationSent] = useState<boolean>(false);

  // Initial speech prompt
  useEffect(() => {
    onStepChange(
      'PHONE_INPUT',
      'Welcome! Please enter your mobile phone number on the keypad to start your walk-in registration.'
    );
  }, []);

  // Fetch available services & providers
  useEffect(() => {
    const loadData = async () => {
      try {
        const srvs = await maClient.getServices();
        setServices(srvs);
        const provs = await maClient.getProviders();
        setProviders(provs);
      } catch (e) {
        console.error('Error loading services:', e);
      }
    };
    loadData();
  }, []);

  // Handle phone keypad
  const handleKeypadPress = (digit: string) => {
    onActivity();
    setErrorMessage(null);
    if (digit === 'BACK') {
      setPhoneNumber((prev) => prev.slice(0, -1));
    } else if (digit === 'CLEAR') {
      setPhoneNumber('');
    } else {
      if (phoneNumber.length < 15) {
        setPhoneNumber((prev) => prev + digit);
      }
    }
  };

  // Handle OTP keypad
  const handleOtpKeypadPress = (digit: string) => {
    onActivity();
    setErrorMessage(null);
    if (digit === 'BACK') {
      setOtp((prev) => prev.slice(0, -1));
    } else if (digit === 'CLEAR') {
      setOtp('');
    } else {
      if (otp.length < 4) {
        const nextOtp = otp + digit;
        setOtp(nextOtp);
        if (nextOtp.length === 4) {
          submitOtp(nextOtp);
        }
      }
    }
  };

  // Send OTP
  const handleSendOtp = async () => {
    onActivity();
    if (!phoneNumber || phoneNumber.replace(/\D/g, '').length < 7) {
      setErrorMessage('Please enter a valid mobile number (at least 7 digits).');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      await maClient.sendOtp(phoneNumber);
      setCurrentStep('OTP_VERIFY');
      onStepChange(
        'OTP_VERIFY',
        'We sent a 4-digit code to your phone. For this demo, please enter 1 2 3 4.'
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP & check if patient already exists
  const submitOtp = async (codeToVerify: string) => {
    onActivity();
    setLoading(true);
    setErrorMessage(null);
    try {
      const verifyRes = await maClient.verifyOtp(phoneNumber, codeToVerify);
      setSessionToken(verifyRes.sessionToken);

      const foundPatients = await maClient.lookupClientsByPhone(phoneNumber, verifyRes.sessionToken);

      if (foundPatients && foundPatients.length > 0) {
        const first = foundPatients[0];
        setExistingPatient(first);
        setPatientName(first.name);
        if (first.age) setPatientAge(first.age);
        if (first.gender) setPatientGender(first.gender);
        setCurrentStep('PATIENT_DETAILS');
        onStepChange(
          'PATIENT_DETAILS',
          `Welcome back ${first.name}! Please confirm your details and reason for today's visit.`
        );
      } else {
        setExistingPatient(null);
        setPatientName('Sarah Connor');
        setCurrentStep('PATIENT_DETAILS');
        onStepChange(
          'PATIENT_DETAILS',
          'Please confirm your name, age, and reason for visit so we can prepare your chart.'
        );
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Invalid code. Please enter 1234.');
    } finally {
      setLoading(false);
    }
  };

  // Proceed from Patient Details to Service Selection
  const handleProceedToService = () => {
    onActivity();
    if (!patientName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    setErrorMessage(null);
    setCurrentStep('SERVICE_SELECT');
    onStepChange(
      'SERVICE_SELECT',
      'Please select the service or department you need today. Next available doctor is selected by default.'
    );
  };

  // Complete Walk-in Registration & Queue Check-in
  const handleConfirmWalkIn = async () => {
    onActivity();
    setLoading(true);
    setErrorMessage(null);

    try {
      // 1. Create or match client in MantraAssist
      let clientId = existingPatient?.id;
      const chosenDoc = providers.find((p) => String(p.id) === selectedProviderId);
      const responsibleDoc = chosenDoc ? chosenDoc.name.replace(/^Dr\.\s*/i, '') : undefined;

      if (!clientId) {
        const newClient = await maClient.createWalkInClient(
          {
            name: patientName,
            phone: phoneNumber,
            age: patientAge,
            gender: patientGender,
            reason: visitReason,
            providerId: selectedProviderId !== 'next_available' ? selectedProviderId : undefined,
            responsible: responsibleDoc,
          },
          sessionToken
        );
        clientId = newClient.id;
      }

      // 2. Immediate Queue Placement via checkinWalkIn
      const idempotencyKey = `walkin_${clientId}_${Date.now()}`;
      const walkinResult = await maClient.checkinWalkIn({
        patient: {
          name: patientName,
          phone: phoneNumber,
        },
        reason: visitReason,
        providerId: selectedProviderId !== 'next_available' ? selectedProviderId : undefined,
        serviceId: selectedServiceId,
        responsible: responsibleDoc,
        idempotencyKey,
      });

      setIssuedTicket(walkinResult.ticket);
      setCurrentStep('TOKEN_ISSUED');

      const roomName = walkinResult.ticket.stationName || 'Doctor Consultation Room';
      onStepChange(
        'TOKEN_ISSUED',
        `Walk-in registration complete! Your queue token is ${walkinResult.ticket.tokenLabel}. Please proceed to ${roomName}.`
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to complete registration. Please speak with front desk staff.');
    } finally {
      setLoading(false);
    }
  };

  // Send SMS / WhatsApp Notification
  const handleSendNotification = async (channel: 'sms' | 'whatsapp') => {
    if (!issuedTicket) return;
    onActivity();
    setLoading(true);
    try {
      await maClient.sendTokenNotification(issuedTicket.id, phoneNumber, channel);
      setNotificationSent(true);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto font-['Outfit'] select-none">
      {/* Progress Steps */}
      <div className="flex items-center justify-between mb-6 px-2">
        {[
          { key: 'PHONE_INPUT', label: '1. Phone', icon: Phone },
          { key: 'OTP_VERIFY', label: '2. Verify', icon: KeyRound },
          { key: 'PATIENT_DETAILS', label: '3. Details', icon: UserCheck },
          { key: 'SERVICE_SELECT', label: '4. Service', icon: Stethoscope },
          { key: 'TOKEN_ISSUED', label: '5. Token', icon: CheckCircle2 },
        ].map((item, idx) => {
          const Icon = item.icon;
          const isActive = currentStep === item.key;
          const isDone =
            (item.key === 'PHONE_INPUT' && currentStep !== 'PHONE_INPUT') ||
            (item.key === 'OTP_VERIFY' && ['PATIENT_DETAILS', 'SERVICE_SELECT', 'TOKEN_ISSUED'].includes(currentStep)) ||
            (item.key === 'PATIENT_DETAILS' && ['SERVICE_SELECT', 'TOKEN_ISSUED'].includes(currentStep)) ||
            (item.key === 'SERVICE_SELECT' && currentStep === 'TOKEN_ISSUED');

          return (
            <div key={item.key} className="flex items-center gap-1.5 sm:gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-accent-indigo-600 text-fg-on-emphasis ring-4 ring-accent-indigo-500/20 shadow-lg shadow-accent-indigo-500/30'
                    : isDone
                    ? 'bg-success-600 text-fg-on-emphasis'
                    : 'bg-emphasis-soft text-fg-muted'
                }`}
              >
                {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
              </div>
              <span
                className={`text-xs font-semibold hidden md:inline ${
                  isActive ? 'text-fg-on-emphasis' : isDone ? 'text-success-fg-400' : 'text-fg-muted'
                }`}
              >
                {item.label}
              </span>
              {idx < 4 && <div className="hidden sm:block w-4 h-[2px] bg-emphasis-soft mx-1" />}
            </div>
          );
        })}
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div className="mb-4 p-4 rounded-xl bg-danger-950/60 border border-danger-500/40 text-danger-fg-200 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-danger-fg-400 shrink-0" />
          <p className="flex-1 font-medium">{errorMessage}</p>
        </div>
      )}

      {/* STEP 1: PHONE INPUT */}
      {currentStep === 'PHONE_INPUT' && (
        <div className="bg-emphasis/90 rounded-3xl border border-emphasis-soft p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          <div className="text-center mb-6">
            <span className="px-3 py-1 rounded-full bg-accent-indigo-500/20 text-accent-indigo-fg-400 border border-accent-indigo-500/30 text-xs font-bold tracking-wider uppercase inline-flex items-center gap-1.5 mb-2">
              <Sparkles className="w-3.5 h-3.5" /> Walk-In Patient Registration
            </span>
            <h2 className="text-2xl font-bold text-fg-on-emphasis tracking-tight">
              Enter Your Mobile Number
            </h2>
            <p className="text-fg-subtle text-sm mt-1">
              We'll link your walk-in visit and send token updates to this number.
            </p>
          </div>

          {/* Phone Display */}
          <div className="mb-6 p-4 rounded-2xl bg-emphasis-deep/80 border-2 border-accent-indigo-500/40 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Phone className="w-6 h-6 text-accent-indigo-fg-400" />
              <span className="text-2xl sm:text-3xl font-mono font-bold text-fg-on-emphasis tracking-wider">
                {phoneNumber || <span className="text-fg-tertiary font-normal">Phone number</span>}
              </span>
            </div>
            {phoneNumber && (
              <button
                onClick={() => handleKeypadPress('CLEAR')}
                className="text-xs font-semibold text-fg-subtle hover:text-fg-on-emphasis px-3 py-1.5 rounded-lg bg-emphasis-soft hover:bg-emphasis-muted"
              >
                Clear
              </button>
            )}
          </div>

          {/* Quick Demo Shortcuts */}
          <div className="mb-6 p-3 rounded-xl bg-emphasis-soft/40 border border-emphasis-muted/50 flex items-center justify-between">
            <span className="text-xs text-fg-subtle">Quick Test Mobile:</span>
            <button
              onClick={() => {
                onActivity();
                setPhoneNumber('+1 (555) 777-8899');
              }}
              className="text-xs font-mono font-bold text-accent-indigo-fg-400 hover:text-accent-indigo-fg-300 py-1 px-2.5 rounded-lg bg-accent-indigo-950/50 border border-accent-indigo-500/30"
            >
              +1 (555) 777-8899
            </button>
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-3 gap-3 mb-6 max-w-sm mx-auto">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '0', 'BACK'].map((key) => (
              <button
                key={key}
                onClick={() => handleKeypadPress(key)}
                className={`h-14 sm:h-16 rounded-2xl text-xl sm:text-2xl font-bold transition-all active:scale-95 flex items-center justify-center ${
                  key === 'BACK'
                    ? 'bg-emphasis-soft text-warning-fg-400 hover:bg-emphasis-muted'
                    : 'bg-emphasis-soft/90 text-fg-on-emphasis hover:bg-emphasis-muted border border-emphasis-muted/60 shadow-md'
                }`}
              >
                {key === 'BACK' ? '⌫' : key}
              </button>
            ))}
          </div>

          {/* CTA */}
          <button
            onClick={handleSendOtp}
            disabled={loading || phoneNumber.length < 5}
            className="w-full h-14 rounded-2xl bg-gradient-to-r from-accent-indigo-600 to-primary-600 hover:from-accent-indigo-500 hover:to-primary-500 text-fg-on-emphasis font-bold flex items-center justify-center gap-2 shadow-xl shadow-accent-indigo-500/25 transition-all disabled:opacity-50"
          >
            {loading ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <span>Continue Registration</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      )}

      {/* STEP 2: OTP VERIFY */}
      {currentStep === 'OTP_VERIFY' && (
        <div className="bg-emphasis/90 rounded-3xl border border-emphasis-soft p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-accent-indigo-500/20 text-accent-indigo-fg-400 mx-auto flex items-center justify-center mb-3 border border-accent-indigo-500/30">
              <KeyRound className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold text-fg-on-emphasis tracking-tight mb-1">
              Enter Verification Code
            </h2>
            <p className="text-fg-subtle text-sm">
              Code sent to <span className="text-fg-on-emphasis font-mono font-semibold">{phoneNumber}</span>
            </p>
            <div className="mt-2 inline-block px-3 py-1 rounded-full bg-success-950/60 border border-success-500/40 text-success-fg-300 text-xs font-semibold">
              Demo Code: <span className="font-mono font-black text-fg-on-emphasis">1234</span>
            </div>
          </div>

          {/* OTP Digits */}
          <div className="flex justify-center gap-3 sm:gap-4 mb-6">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className={`w-14 h-16 sm:w-16 sm:h-20 rounded-2xl border-2 flex items-center justify-center text-3xl font-mono font-bold transition-all ${
                  otp[index]
                    ? 'border-accent-indigo-500 bg-accent-indigo-950/40 text-fg-on-emphasis shadow-lg shadow-accent-indigo-500/20'
                    : 'border-emphasis-muted bg-emphasis-deep/60 text-fg-tertiary'
                }`}
              >
                {otp[index] || '•'}
              </div>
            ))}
          </div>

          {/* OTP Keypad */}
          <div className="grid grid-cols-3 gap-3 mb-6 max-w-sm mx-auto">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLEAR', '0', 'BACK'].map((key) => (
              <button
                key={key}
                onClick={() => handleOtpKeypadPress(key)}
                className={`h-14 sm:h-16 rounded-2xl text-xl sm:text-2xl font-bold transition-all active:scale-95 flex items-center justify-center ${
                  key === 'BACK' || key === 'CLEAR'
                    ? 'bg-emphasis-soft text-warning-fg-400 hover:bg-emphasis-muted text-sm'
                    : 'bg-emphasis-soft/90 text-fg-on-emphasis hover:bg-emphasis-muted border border-emphasis-muted/60 shadow-md'
                }`}
              >
                {key === 'BACK' ? '⌫' : key}
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex justify-between items-center pt-2 border-t border-emphasis-soft">
            <button
              onClick={() => {
                onActivity();
                setCurrentStep('PHONE_INPUT');
                setOtp('');
              }}
              className="text-xs font-semibold text-fg-subtle hover:text-fg-on-emphasis flex items-center gap-1.5 py-2 px-3 rounded-lg hover:bg-emphasis-soft"
            >
              <ArrowLeft className="w-4 h-4" /> Change Number
            </button>
            <button
              onClick={() => submitOtp('1234')}
              className="text-xs font-bold text-accent-indigo-fg-400 hover:text-accent-indigo-fg-300 py-2 px-3 rounded-lg hover:bg-accent-indigo-950/50"
            >
              Auto-Fill 1234
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: PATIENT DETAILS & REASON */}
      {currentStep === 'PATIENT_DETAILS' && (
        <div className="bg-emphasis/90 rounded-3xl border border-emphasis-soft p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-fg-on-emphasis tracking-tight mb-1">
              Patient Information
            </h2>
            <p className="text-fg-subtle text-sm">
              Please confirm your details for today's medical chart.
            </p>
          </div>

          <div className="space-y-4 mb-6">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-fg-faint uppercase tracking-wider mb-1.5">
                Full Name
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => {
                    onActivity();
                    setPatientName(e.target.value);
                  }}
                  placeholder="e.g. Sarah Connor"
                  className="flex-1 px-4 py-3.5 rounded-xl bg-emphasis-deep border border-emphasis-muted text-fg-on-emphasis font-semibold focus:outline-none focus:border-accent-indigo-500"
                />
              </div>
              {/* Quick name chips */}
              <div className="flex gap-2 mt-2">
                {['Sarah Connor', 'David Miller', 'Anita Roy'].map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      onActivity();
                      setPatientName(name);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-emphasis-soft hover:bg-emphasis-muted text-fg-faint border border-emphasis-muted"
                  >
                    + {name}
                  </button>
                ))}
              </div>
            </div>

            {/* Age & Gender Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-fg-faint uppercase tracking-wider mb-1.5">
                  Age
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[24, 32, 48, 65].map((ageVal) => (
                    <button
                      key={ageVal}
                      type="button"
                      onClick={() => {
                        onActivity();
                        setPatientAge(ageVal);
                      }}
                      className={`py-2 rounded-xl text-xs font-bold transition-all ${
                        patientAge === ageVal
                          ? 'bg-accent-indigo-600 text-fg-on-emphasis'
                          : 'bg-emphasis-soft text-fg-faint hover:bg-emphasis-muted border border-emphasis-muted'
                      }`}
                    >
                      {ageVal}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-fg-faint uppercase tracking-wider mb-1.5">
                  Gender
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['Female', 'Male', 'Other'].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        onActivity();
                        setPatientGender(g);
                      }}
                      className={`py-2 rounded-xl text-xs font-bold transition-all ${
                        patientGender === g
                          ? 'bg-accent-indigo-600 text-fg-on-emphasis'
                          : 'bg-emphasis-soft text-fg-faint hover:bg-emphasis-muted border border-emphasis-muted'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Reason for Visit */}
            <div>
              <label className="block text-xs font-bold text-fg-faint uppercase tracking-wider mb-1.5">
                Primary Reason for Visit
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  'General Consultation / Fever',
                  'Routine Health Checkup',
                  'Cardiology / Blood Pressure',
                  'Dental Care / Tooth Pain',
                  'Prescription Refill',
                  'Lab Tests / Blood Work',
                ].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => {
                      onActivity();
                      setVisitReason(reason);
                    }}
                    className={`p-3 rounded-xl text-left text-xs font-semibold transition-all border ${
                      visitReason === reason
                        ? 'bg-accent-indigo-950/60 border-accent-indigo-500 text-fg-on-emphasis shadow-md'
                        : 'bg-emphasis-soft/80 border-emphasis-muted text-fg-faint hover:bg-emphasis-soft'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => {
                onActivity();
                setCurrentStep('PHONE_INPUT');
              }}
              className="px-4 py-3.5 rounded-xl bg-emphasis-soft hover:bg-emphasis-muted text-fg-faint text-xs font-bold"
            >
              Back
            </button>
            <button
              onClick={handleProceedToService}
              className="flex-1 py-3.5 rounded-xl bg-accent-indigo-600 hover:bg-accent-indigo-500 text-fg-on-emphasis text-base font-bold flex items-center justify-center gap-2 shadow-lg shadow-accent-indigo-500/20"
            >
              <span>Choose Doctor & Service</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: SERVICE & DOCTOR SELECTION */}
      {currentStep === 'SERVICE_SELECT' && (
        <div className="bg-emphasis/90 rounded-3xl border border-emphasis-soft p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-fg-on-emphasis tracking-tight mb-1">
              Select Department & Doctor
            </h2>
            <p className="text-fg-subtle text-sm">
              We'll assign your queue ticket immediately.
            </p>
          </div>

          {/* Service Cards */}
          <div className="space-y-3 mb-6">
            {[
              {
                id: 'srv_consult',
                title: 'General Physician Consultation',
                desc: 'Fever, cough, cold, flu, general wellness check',
                icon: Stethoscope,
                color: 'blue',
              },
              {
                id: 'srv_cardio',
                title: 'Cardiology Specialist',
                desc: 'Blood pressure, chest check, ECG review',
                icon: Heart,
                color: 'rose',
              },
              {
                id: 'srv_dental',
                title: 'Dental Clinic',
                desc: 'Toothache, cleaning, dental consultation',
                icon: Smile,
                color: 'amber',
              },
            ].map((srv) => {
              const Icon = srv.icon;
              const isSelected = selectedServiceId === srv.id;
              return (
                <button
                  key={srv.id}
                  onClick={() => {
                    onActivity();
                    setSelectedServiceId(srv.id);
                  }}
                  className={`w-full p-4 rounded-2xl text-left border transition-all flex items-center justify-between group active:scale-[0.99] ${
                    isSelected
                      ? 'bg-accent-indigo-950/60 border-accent-indigo-500 shadow-lg shadow-accent-indigo-500/20'
                      : 'bg-emphasis-soft/80 border-emphasis-muted hover:bg-emphasis-soft'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                        isSelected
                          ? 'bg-accent-indigo-600 text-fg-on-emphasis'
                          : 'bg-emphasis-soft text-fg-subtle group-hover:text-fg-on-emphasis'
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-fg-on-emphasis">{srv.title}</h4>
                      <p className="text-xs text-fg-subtle">{srv.desc}</p>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      isSelected
                        ? 'border-accent-indigo-400 bg-accent-indigo-600 text-fg-on-emphasis'
                        : 'border-neutral-solid-strong'
                    }`}
                  >
                    {isSelected && <div className="w-2 h-2 rounded-full bg-surface" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Doctor Selection (Default: Next Available) */}
          <div className="mb-6 p-4 rounded-2xl bg-emphasis-deep/80 border border-emphasis-soft">
            <label className="block text-xs font-bold text-fg-faint uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Assigned Practitioner</span>
              <span className="text-success-fg-400 font-normal">Shortest wait time</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onActivity();
                  setSelectedProviderId('next_available');
                }}
                className={`p-3 rounded-xl text-left text-xs font-bold border transition-all flex items-center justify-between ${
                  selectedProviderId === 'next_available'
                    ? 'bg-success-950/60 border-success-500 text-success-fg-300 shadow-sm'
                    : 'bg-emphasis border-emphasis-soft text-fg-faint hover:bg-emphasis-soft'
                }`}
              >
                <div>
                  <div className="text-fg-on-emphasis">Next Available Doctor</div>
                  <div className="text-[10px] text-success-fg-400 font-normal">Recommended (~5m wait)</div>
                </div>
                {selectedProviderId === 'next_available' && (
                  <CheckCircle2 className="w-4 h-4 text-success-fg-400" />
                )}
              </button>

              {providers.map((prov) => {
                const isSelected = selectedProviderId === String(prov.id);
                return (
                  <button
                    key={prov.id}
                    type="button"
                    onClick={() => {
                      onActivity();
                      setSelectedProviderId(String(prov.id));
                    }}
                    className={`p-3 rounded-xl text-left text-xs font-bold border transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-primary-950/60 border-primary-500 text-primary-fg-300 shadow-sm'
                        : 'bg-emphasis border-emphasis-soft text-fg-faint hover:bg-emphasis-soft'
                    }`}
                  >
                    <div>
                      <div className="text-fg-on-emphasis">{prov.name}</div>
                      <div className="text-[10px] text-fg-subtle font-normal">
                        {prov.specialty || prov.specialization || 'Consultant'}
                      </div>
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-primary-fg-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Book & Join Queue CTA */}
          <div className="flex gap-3">
            <button
              onClick={() => {
                onActivity();
                setCurrentStep('PATIENT_DETAILS');
              }}
              className="px-4 py-4 rounded-2xl bg-emphasis-soft hover:bg-emphasis-muted text-fg-faint text-xs font-bold"
            >
              Back
            </button>
            <button
              onClick={handleConfirmWalkIn}
              disabled={loading}
              className="flex-1 h-16 rounded-2xl bg-gradient-to-r from-success-600 via-accent-teal-600 to-success-500 hover:from-success-500 hover:to-accent-teal-500 text-fg-on-emphasis text-lg font-bold flex items-center justify-center gap-3 shadow-xl shadow-success-600/30 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? (
                <RefreshCw className="w-6 h-6 animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-6 h-6" />
                  <span>Join Queue & Get Token</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: TOKEN ISSUED */}
      {currentStep === 'TOKEN_ISSUED' && issuedTicket && (
        <div className="bg-emphasis/90 rounded-3xl border border-success-500/40 p-6 sm:p-8 shadow-2xl backdrop-blur-xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-success-500/20 text-success-fg-400 border border-success-500/40 text-sm font-bold uppercase tracking-wider mb-4 animate-bounce">
            <CheckCircle2 className="w-4 h-4" /> Registration Successful!
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-fg-on-emphasis tracking-tight mb-1">
            You're in the Queue, {patientName}!
          </h2>
          <p className="text-fg-subtle text-sm mb-6">
            Your patient chart has been created in MantraAssist. Please note your token.
          </p>

          {/* Token Hero Display */}
          <div className="max-w-md mx-auto p-6 sm:p-8 rounded-3xl bg-gradient-to-b from-emphasis-deep via-emphasis to-success-950/30 border-2 border-success-500/50 shadow-2xl mb-6">
            <p className="text-xs font-bold text-fg-subtle uppercase tracking-widest mb-1">
              Your Queue Token
            </p>
            <div className="text-5xl sm:text-6xl font-black font-mono text-transparent bg-clip-text bg-gradient-to-r from-success-400 via-accent-teal-300 to-accent-cyan-400 tracking-wider my-2">
              {issuedTicket.tokenLabel}
            </div>
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-fg-subtle mt-2">
              <Clock className="w-4 h-4 text-success-fg-400" />
              <span>Estimated Wait: ~{issuedTicket.estimatedWaitMin || 10} mins</span>
            </div>
          </div>

          {/* Direction Banner */}
          {(() => {
            const matchedRoom = findRoomForAppointment({
              serviceId: selectedServiceId,
              employeeId: selectedProviderId !== 'next_available' ? selectedProviderId : undefined,
            });
            const roomDirections = matchedRoom?.direction || 'Please proceed following hallway signs. Your token will be announced on screen.';
            return (
              <div className="p-4 rounded-2xl bg-emphasis-soft/80 border border-emphasis-muted/60 max-w-md mx-auto mb-6 flex items-center gap-4 text-left">
                <div className="w-12 h-12 rounded-xl bg-accent-indigo-600/20 border border-accent-indigo-500/30 text-accent-indigo-fg-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-accent-indigo-fg-400 uppercase tracking-wider">
                    {matchedRoom?.roomNumber ? `Where to go (Room #${matchedRoom.roomNumber}):` : 'Where to go:'}
                  </p>
                  <h4 className="text-base font-bold text-fg-on-emphasis">
                    {matchedRoom?.name || issuedTicket.stationName || 'Doctor Consultation Room'}
                  </h4>
                  <p className="text-xs text-fg-faint mt-0.5 leading-relaxed">
                    {roomDirections}
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Receipts */}
          <div className="max-w-md mx-auto mb-6">
            {notificationSent ? (
              <div className="p-3 rounded-xl bg-success-950/60 border border-success-500/40 text-success-fg-300 text-xs font-semibold flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Token receipt sent to {phoneNumber}
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => handleSendNotification('sms')}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-emphasis-soft hover:bg-emphasis-muted border border-emphasis-muted text-fg-faint hover:text-fg-on-emphasis text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageSquare className="w-4 h-4 text-primary-fg-400" /> Send SMS Receipt
                </button>
                <button
                  onClick={() => handleSendNotification('whatsapp')}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-emphasis-soft hover:bg-emphasis-muted border border-emphasis-muted text-fg-faint hover:text-fg-on-emphasis text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageSquare className="w-4 h-4 text-success-fg-400" /> WhatsApp Receipt
                </button>
              </div>
            )}
          </div>

          {/* Return CTA */}
          <button
            onClick={() => {
              onActivity();
              onFinish();
            }}
            className="w-full max-w-md mx-auto h-14 rounded-2xl bg-accent-indigo-600 hover:bg-accent-indigo-500 text-fg-on-emphasis font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-accent-indigo-500/25 transition-all"
          >
            <span>Done / Return to Home</span>
          </button>
        </div>
      )}
    </div>
  );
};
