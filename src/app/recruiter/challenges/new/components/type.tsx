export interface CriterionDraft {
    key :string;
    name : string;
    weight : string;
}

export interface CriterionResponse {
    id :string;
    name: string;
    description : string | null;
    weight : number;
    maxScore : number;
}

export interface StageResponse { 
    id: string;
    name :string;
    instruction : string;
    order : number;
    criteria : CriterionResponse[];
}

export interface CreatedChallenge {
    id :string;
    title : string;
    position :string;
    description : string;
    createdAt : string;
    stages : StageResponse[];
}

export interface createChallengeResponses {
    challenge : CreatedChallenge
}