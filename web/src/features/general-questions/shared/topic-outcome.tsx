import { type GeneralQuestionTopic, outcomeLabels } from "./types";

export function TopicOutcomeNotice({
  topic,
}: {
  topic: Pick<
    GeneralQuestionTopic,
    "outcome" | "record_url" | "question_summary"
  >;
}) {
  if (!topic.outcome) return null;
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-sm text-mirai-text">
      <span className="inline-block rounded-full bg-mirai-surface-muted px-3 py-1 text-xs font-bold">
        {outcomeLabels[topic.outcome]}
      </span>
      <p className="mt-2 leading-relaxed">{topic.question_summary}</p>
      {topic.record_url && (
        <a
          className="mt-2 inline-block underline"
          href={topic.record_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          本会議の会議録を確認する ↗
        </a>
      )}
    </div>
  );
}
