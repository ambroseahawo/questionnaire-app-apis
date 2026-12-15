import { FindCriteriaOptions } from "@/utils/types";

export interface FindQuestionnaireCriteria {
  id?: string;
  title?: string;
  slug?: string;
  createdBy?: string;
}

export interface FindQuestionnaireOptions extends FindCriteriaOptions {}
