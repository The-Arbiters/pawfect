import { AlertCircle } from "lucide-react";

/** The clinical disclaimer, shared by the article list and the article page so the wording always matches. */
export default function ClinicalDisclaimer() {
  return (
    <div className="mt-16 bg-cream/70 rounded-3xl p-6 sm:p-8 border border-cream flex items-start gap-4 max-w-4xl mx-auto">
      <AlertCircle className="w-6 h-6 text-oxford shrink-0 mt-0.5" />
      <div className="text-sm text-text leading-relaxed">
        <h4 className="font-bold text-oxford mb-1">Clinical Information Disclaimer</h4>
        <p>
          Educational content published on Pawfect is intended solely for pet parent knowledge and preventive wellness awareness. It should never replace individual diagnostic judgment or treatment prescribed by a licensed, in-person veterinary practitioner.
        </p>
      </div>
    </div>
  );
}
