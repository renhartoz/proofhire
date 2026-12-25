export interface CriterionDraft {
  key: string;
  name: string;
  weight: string;
  minScore: string;
}

export interface StageDraft {
  key: string;
  name: string;
  instructions: string;
  passThreshold: string;
  criteria: CriterionDraft[];
}

export interface CriterionResponse {
  id: string;
  name: string;
  description: string | null;
  weight: number;
  maxScore: number;
  minScore: number;
}

export interface StageResponse {
  id: string;
  name: string;
  instructions: string;
  order: number;
  passThreshold: number;
  isRubricLocked: boolean;
  criteria: CriterionResponse[];
}

export interface CreatedChallenge {
  id: string;
  title: string;
  position: string;
  description: string;
  createdAt: string;
  stages: StageResponse[];
}

export interface CreateChallengeResponse {
  challenge: CreatedChallenge;
}
