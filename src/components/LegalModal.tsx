import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck, Info, X, Phone } from 'lucide-react';
import { CONTACT_NUMBERS } from './ContactBar';

export type LegalModalType = 'privacy' | 'disclaimer' | null;

interface LegalModalProps {
  type: LegalModalType;
  onClose: () => void;
}

const ContactNumbersInline: React.FC = () => (
  <span className="font-mono font-semibold text-blue-700">
    {CONTACT_NUMBERS.map((contact, index) => (
      <React.Fragment key={contact.raw}>
        {index > 0 && <span className="text-slate-400">{', '}</span>}
        <a href={`tel:${contact.raw}`} className="hover:underline">
          {contact.raw}
        </a>
      </React.Fragment>
    ))}
  </span>
);

const PrivacyPolicyContent: React.FC = () => (
  <>
    <p className="text-xs font-medium text-slate-500">
      Effective Date: December 17, 2026
    </p>

    <p>
      At KBR Holidays, we respect your privacy. This website is designed solely to showcase our
      fleet, display bus availability dates, and provide contact details for inquiries. We do not
      process online payments or collect banking, card, or UPI details on this website.
    </p>

    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">Information We Receive</h4>
      <p>
        When you call us, message us on WhatsApp, or submit an inquiry through this website, we may
        receive your name, phone number, travel dates, and trip details.
      </p>
    </section>

    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">How We Use Your Information</h4>
      <p>
        Your contact details are used strictly to check bus availability, share fare estimates, and
        coordinate your travel booking. We never sell, rent, or share your personal information with
        third parties for marketing purposes.
      </p>
    </section>

    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">Technical &amp; Hosting Data</h4>
      <p>
        Like most websites, basic non-personal technical data (such as browser type, device type,
        and general page access logs) may be automatically processed by our web hosting provider to
        keep the site running securely.
      </p>
    </section>

    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">Third-Party Links</h4>
      <p>
        Clicking call, WhatsApp, map, or social media buttons on our site will take you to external
        apps or websites, which are governed by their own privacy policies.
      </p>
    </section>

    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">Contact &amp; Data Removal</h4>
      <p>
        If you have any questions about this policy or would like us to delete your contact details
        from our inquiry records, please contact us at <ContactNumbersInline />.
      </p>
    </section>
  </>
);

const DisclaimerContent: React.FC = () => (
  <>
    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">Indicative Availability Only</h4>
      <p>
        The bus availability dates displayed on this website are updated regularly for customer
        convenience, but they are indicative only. Because bookings are finalized offline via phone
        and WhatsApp, a date shown as &ldquo;Available&rdquo; may be booked by another customer
        before the website is updated.
      </p>
    </section>

    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">Booking Confirmation</h4>
      <p>
        A bus is officially reserved only after direct confirmation from KBR Holidays over phone or
        WhatsApp and receipt of the agreed advance payment.
      </p>
    </section>

    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">Fleet Images &amp; Specifications</h4>
      <p>
        Bus photos, seating layouts, and amenity details shown on this website are for general
        reference. Specific vehicle allocation, rental tariffs, driver batta, toll charges, state
        permits, parking fees, and cancellation terms will be confirmed directly during your
        inquiry.
      </p>
    </section>

    <section className="space-y-1.5">
      <h4 className="text-sm font-bold text-slate-900">Schedule &amp; Delays</h4>
      <p>
        KBR Holidays is not liable for travel delays or route adjustments caused by traffic,
        weather, road conditions, or circumstances beyond our control.
      </p>
    </section>
  </>
);

export const LegalModal: React.FC<LegalModalProps> = ({ type, onClose }) => {
  const isPrivacy = type === 'privacy';

  return createPortal(
    <AnimatePresence>
      {type && (
        <motion.div
          key="legal-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-modal-title"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-xl max-h-[calc(100dvh-1.5rem)] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-[#2B579A] to-blue-700 text-white shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  {isPrivacy ? (
                    <ShieldCheck className="w-5 h-5 text-white" />
                  ) : (
                    <Info className="w-5 h-5 text-white" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3
                    id="legal-modal-title"
                    className="font-bold text-base sm:text-lg leading-tight truncate"
                  >
                    {isPrivacy ? 'Privacy Policy' : 'Availability Disclaimer'}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-blue-100 font-medium truncate">
                    KBR Holidays · Journey Beyond Dreams
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                autoFocus
                aria-label={`Close ${isPrivacy ? 'Privacy Policy' : 'Availability Disclaimer'}`}
                className="shrink-0 p-2 text-blue-100 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="px-5 sm:px-6 py-5 overflow-y-auto min-h-0 space-y-4 text-sm text-slate-600 leading-relaxed">
              {isPrivacy ? <PrivacyPolicyContent /> : <DisclaimerContent />}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <a
                href={`tel:${CONTACT_NUMBERS[0].raw}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call Support</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default LegalModal;
