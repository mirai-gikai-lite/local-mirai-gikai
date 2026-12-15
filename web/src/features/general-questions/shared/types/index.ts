export const TOPIC_OUTCOMES = [
  "withdrawn",
  "time_expired",
  "covered_elsewhere",
] as const;
export type TopicOutcome = (typeof TOPIC_OUTCOMES)[number];
export const outcomeLabels: Record<TopicOutcome, string> = {
  withdrawn: "取り下げ",
  time_expired: "時間切れ",
  covered_elsewhere: "別の項目で質問",
};

export type GeneralQuestionTopic = {
  outcome?: TopicOutcome;
  record_url?: string;
  title: string;
  question_summary: string;
  answer_summary: string;
  answerer_role: string;
  answerer_name: string;
  block_summary?: string | null;
};

/** 代表質問（会派を代表して行う質問）と一般質問の別 */
export type QuestionType = "general" | "representative";

export type GeneralQuestion = {
  id: string;
  council_session_id: string;
  question_type: string;
  questioner_name: string;
  questioner_party: string | null;
  questioner_number: number | null;
  session_day: number;
  question_order: number;
  summary: string | null;
  topics: GeneralQuestionTopic[];
  source_url: string | null;
  publish_status: string;
  created_at: string;
  updated_at: string;
};
