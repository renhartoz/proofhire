export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: "CANDIDATE" | "RECRUITER";
  createdAt: string;
}

export interface AuthResponse {
  user: AuthUserDto;
}
