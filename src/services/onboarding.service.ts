import api from "@/lib/axios";

export interface OnboardingStep {
  key: string;
  title: string;
  description: string;
  href: string;
  done: boolean;
  optional: boolean;
}

export interface OnboardingStatus {
  steps: OnboardingStep[];
  completed: number;
  total: number;
  all_required_done: boolean;
}

const onboardingService = {
  async getStatus(): Promise<OnboardingStatus> {
    const response = await api.get<{ success: boolean; data: OnboardingStatus }>(
      "/api/onboarding",
    );
    return response.data.data;
  },
};

export default onboardingService;
