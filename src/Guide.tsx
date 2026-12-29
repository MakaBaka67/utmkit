import { useRef, useState } from "react";
import { Globe2, CircleHelp, X, ArrowRight } from "lucide-react";
import { useLanguage, setLanguage } from "./i18n";
import "./guide.css";
const steps = [
  [
    "Start with a destination",
    "Choose a channel preset, enter a campaign name and compare the original link with the generated one. Try a source containing an ampersand.",
    "Magsimula sa destinasyon",
    "Pumili ng channel, maglagay ng pangalan ng kampanya at ihambing ang dalawang link. Subukan ang source na may ampersand.",
  ],
  [
    "Check your tracking",
    "Open Validate and paste a link. Review duplicate tags and spelling suggestions before copying. The tool never opens the destination.",
    "Suriin ang mga tag",
    "Buksan ang pagsusuri at ilagay ang link. Tingnan kung may doble o maling baybay bago kopyahin. Hindi binubuksan ng tool ang link.",
  ],
  [
    "Prepare a batch",
    "In Bulk CSV, download the sample, replace its example rows and import it. Edit flagged entries before exporting your results.",
    "Maghanda ng maraming link",
    "I-download ang halimbawang CSV, palitan ang mga linya at i-import ito. Ayusin ang mga may babala bago i-export.",
  ],
];

export default function Guide() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const fil = useLanguage();
  const pick = (en: string, ph: string) => (fil ? ph : en);
  const last = step === steps.length - 1;
  return (
    <div className="shell guide-row">
      <button
        type="button"
        onClick={() => {
          setStep(0);
          dialog.current?.showModal();
        }}
      >
        <CircleHelp size={16} />
        {pick("Quick tour", "Gabay")}
      </button>
      <button
        type="button"
        onClick={() => setLanguage(!fil)}
        lang={fil ? "en" : "fil"}
      >
        <Globe2 size={16} />
        {pick("Filipino", "English")}
      </button>
      <dialog className="guide-sheet" ref={dialog} aria-labelledby="tour-title">
        <div className="tour-top">
          <strong>
            UTMKit · {step + 1} / {steps.length}
          </strong>
          <button
            type="button"
            aria-label={pick("Close tour", "Isara ang gabay")}
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <div aria-live="polite">
          <h2 id="tour-title">{steps[step][fil ? 2 : 0]}</h2>
          <p>{steps[step][fil ? 3 : 1]}</p>
        </div>
        <div className="tour-bottom">
          <button
            type="button"
            disabled={!step}
            onClick={() => setStep(step - 1)}
          >
            {pick("Back", "Bumalik")}
          </button>
          <button
            type="button"
            onClick={() => (last ? dialog.current?.close() : setStep(step + 1))}
          >
            {last ? pick("Finish", "Tapos") : pick("Next", "Susunod")}{" "}
            <ArrowRight size={16} />
          </button>
        </div>
      </dialog>
    </div>
  );
}
