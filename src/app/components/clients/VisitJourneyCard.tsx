/**
 * VisitJourneyCard.tsx
 * Path: src/app/components/clients/VisitJourneyCard.tsx
 *
 * MantraAssist Staff component for tracking and advancing a patient's active visit journey:
 * - Shows current visit token (e.g. D-001), appointment source, check-in timestamp
 * - Visual step timeline (Check-in -> Doctor Consultation -> Pharmacy -> Tests -> Completed)
 * - 1-Click stage advance buttons for clinic staff
 * - Reads/writes through IMaClient (MockMaClient)
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  Clock,
  CheckCircle2,
  ArrowRight,
  Stethoscope,
  Pill,
  FlaskConical,
  CreditCard,
  Sparkles,
  RefreshCw,
  Ticket,
} from 'lucide-react';
import { getMaClient } from '../../../reception/lib/api/maClient';
import type { Journey, QueueTicket, Station } from '../../../reception/types/reception';
import { toast } from 'sonner';

interface VisitJourneyCardProps {
  clientId: string;
  clientName: string;
  clientPhone?: string;
}

export const VisitJourneyCard: React.FC<VisitJourneyCardProps> = ({
  clientId,
  clientName,
  clientPhone,
}) => {
  const maClient = getMaClient();

  const [loading, setLoading] = useState<boolean>(true);
  const [activeJourney, setActiveJourney] = useState<Journey | null>(null);
  const [activeTicket, setActiveTicket] = useState<QueueTicket | null>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [advancing, setAdvancing] = useState<boolean>(false);

  const loadVisitData = useCallback(async () => {
    setLoading(true);
    try {
      const allStations = await maClient.getStations();
      setStations(allStations);

      // Search station queues for any active ticket belonging to this client
      let foundTicket: QueueTicket | null = null;
      for (const st of allStations) {
        const q = await maClient.getStationQueue(st.id);
        const match = q.find(
          (t: QueueTicket) =>
            t.clientId === clientId ||
            (clientPhone && t.clientPhone?.replace(/\D/g, '') === clientPhone.replace(/\D/g, ''))
        );
        if (match) {
          foundTicket = match;
          break;
        }
      }

      setActiveTicket(foundTicket);

      if (foundTicket?.journeyId) {
        const j = await maClient.getJourney(foundTicket.journeyId);
        setActiveJourney(j);
      } else {
        setActiveJourney(null);
      }
    } catch (err) {
      console.error('Failed to load visit journey:', err);
    } finally {
      setLoading(false);
    }
  }, [clientId, clientPhone]);

  useEffect(() => {
    loadVisitData();
  }, [loadVisitData]);

  // Stage Advancement Handler
  const handleAdvanceStage = async (nextStationType: 'pharmacy' | 'lab' | 'billing' | 'completed') => {
    if (!activeTicket) return;
    setAdvancing(true);

    try {
      if (nextStationType === 'completed') {
        await maClient.completeTicket(activeTicket.id, []);
        toast.success(`Visit for ${clientName} marked as completed.`);
      } else {
        // Find target station
        const targetStation = stations.find((s) => s.type === nextStationType);
        if (targetStation) {
          await maClient.completeTicket(activeTicket.id, [targetStation.id]);
          toast.success(`Patient moved to ${targetStation.name}.`);
        } else {
          await maClient.completeTicket(activeTicket.id, []);
          toast.success(`Stage advanced.`);
        }
      }
      await loadVisitData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to advance stage');
    } finally {
      setAdvancing(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs text-fg-muted font-medium">
          <RefreshCw className="w-4 h-4 animate-spin text-primary-fg-500" />
          <span>Checking active visit journey...</span>
        </div>
      </div>
    );
  }

  if (!activeTicket) {
    return (
      <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-surface-muted flex items-center justify-center text-fg-muted">
              <Ticket className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-fg font-['Outfit']">Reception Visit Status</h4>
              <p className="text-[11px] text-fg-muted">No active clinic visit or queue token today.</p>
            </div>
          </div>
          <button
            onClick={loadVisitData}
            className="p-1.5 rounded-lg hover:bg-surface-muted text-fg-subtle hover:text-fg-tertiary transition-colors"
            title="Refresh status"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border-2 border-primary-200 bg-gradient-to-br from-primary-50/50 via-surface to-accent-indigo-50/30 p-5 shadow-xs font-['Outfit']">
      {/* Header with Token */}
      <div className="flex items-center justify-between pb-3 border-b border-primary-100 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary-600 text-fg-on-emphasis flex items-center justify-center font-bold text-sm shadow-sm shadow-primary-500/20">
            <Ticket className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold text-fg uppercase tracking-wider">
                Active Clinic Visit
              </h4>
              <span className="px-2 py-0.5 rounded-full bg-primary-100 text-primary-fg-700 text-[10px] font-bold border border-primary-200">
                Token: {activeTicket.tokenLabel}
              </span>
            </div>
            <p className="text-xs text-fg-tertiary flex items-center gap-1.5 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-primary-fg-600" />
              <span className="font-semibold text-fg-soft">{activeTicket.stationName}</span>
              <span>•</span>
              <span className="capitalize">{activeTicket.status}</span>
            </p>
          </div>
        </div>

        <button
          onClick={loadVisitData}
          className="p-1.5 rounded-lg hover:bg-primary-100/60 text-primary-fg-600 transition-colors"
          title="Refresh visit state"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Quick Stage Progression Timeline */}
      <div className="py-2 mb-3">
        <p className="text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-2">
          Visit Journey Stages
        </p>
        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          <div className="p-2 rounded-lg bg-success-100 border border-success-300 text-success-fg-800 font-bold">
            <CheckCircle2 className="w-3.5 h-3.5 mx-auto mb-1 text-success-fg-600" />
            <span>Check-in</span>
          </div>

          <div className="p-2 rounded-lg bg-primary-100 border border-primary-300 text-primary-fg-800 font-bold">
            <Stethoscope className="w-3.5 h-3.5 mx-auto mb-1 text-primary-fg-600" />
            <span>Doctor</span>
          </div>

          <div className="p-2 rounded-lg bg-surface-muted border border-line text-fg-tertiary">
            <Pill className="w-3.5 h-3.5 mx-auto mb-1 text-fg-subtle" />
            <span>Pharmacy</span>
          </div>

          <div className="p-2 rounded-lg bg-surface-muted border border-line text-fg-tertiary">
            <CreditCard className="w-3.5 h-3.5 mx-auto mb-1 text-fg-subtle" />
            <span>Completed</span>
          </div>
        </div>
      </div>

      {/* Staff Actions to Advance Stage */}
      <div className="pt-2 border-t border-primary-100 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-fg-tertiary font-medium">Staff Actions:</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleAdvanceStage('pharmacy')}
            disabled={advancing}
            className="px-2.5 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors disabled:opacity-50"
          >
            <Pill className="w-3.5 h-3.5" />
            <span>Send to Pharmacy</span>
          </button>

          <button
            onClick={() => handleAdvanceStage('completed')}
            disabled={advancing}
            className="px-2.5 py-1.5 rounded-lg bg-success-600 hover:bg-success-700 text-fg-on-emphasis text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Complete Visit</span>
          </button>
        </div>
      </div>
    </div>
  );
};
