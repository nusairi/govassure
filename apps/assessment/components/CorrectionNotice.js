import Link from "next/link";
import { outcomesToReview } from "../lib/storage";

function OutcomeLinks({ outcomes }) {
  return outcomes.map((igp, i) => (
    <span key={igp.id}>
      {i > 0 && (i === outcomes.length - 1 ? " and " : ", ")}
      <Link href={`/assessment/${igp.principleId.toLowerCase()}`} className="govuk-link">
        {igp.code}
      </Link>
    </span>
  ));
}

/**
 * Shown while a saved assessment still holds answers from before the framework data was corrected
 * (data/corrections.js). It goes once each of them has been answered again or checked.
 */
export default function CorrectionNotice({ responses }) {
  const outcomes = outcomesToReview(responses);
  if (!outcomes.length) return null;
  const again = outcomes.filter((igp) => responses[igp.id].review.action === "reanswer");
  const check = outcomes.filter((igp) => responses[igp.id].review.action === "recheck");

  return (
    <div className="govuk-notification-banner" role="region" aria-labelledby="correction-title">
      <div className="govuk-notification-banner__header">
        <h2 className="govuk-notification-banner__title" id="correction-title">
          Correction
        </h2>
      </div>
      <div className="govuk-notification-banner__content">
        <p className="govuk-notification-banner__heading">
          We got parts of CAF v4.0 wrong, and {outcomes.length} of your answers {outcomes.length === 1 ? "needs" : "need"}{" "}
          another look
        </p>
        <p className="govuk-body">
          This tool used to leave out three outcomes (C1.d, C1.e and C1.f). It asked the wrong question for some others, or
          gave no &ldquo;Partially achieved&rdquo; option. That is now put right.
        </p>
        <ul className="govuk-list govuk-list--bullet" style={{ marginBottom: 0 }}>
          {again.length > 0 && (
            <li>
              Answer again, because the question was wrong: <OutcomeLinks outcomes={again} />. Your notes are still there.
            </li>
          )}
          {check.length > 0 && (
            <li>
              Check your answer, because &ldquo;Partially achieved&rdquo; was missing: <OutcomeLinks outcomes={check} />.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
