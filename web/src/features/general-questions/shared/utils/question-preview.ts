import { type GeneralQuestion, outcomeLabels } from "../types";

export function firstAskedTopic(question: GeneralQuestion) {
  return question.topics.find((t) => !t.outcome);
}

export function questionHeadline(question: GeneralQuestion) {
  const asked = firstAskedTopic(question);
  if (asked) return asked.title;
  const first = question.topics[0];
  return first?.outcome
    ? `【${outcomeLabels[first.outcome]}】${first.title}`
    : question.summary;
}
