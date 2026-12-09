import type { ComponentType } from "react";
import { DashboardScreen } from "@/components/tour/screens/dashboard";
import { DesignScreen } from "@/components/tour/screens/design";
import { DetailsScreen } from "@/components/tour/screens/details";
import { FinishScreen } from "@/components/tour/screens/finish";
import { GuestInviteScreen } from "@/components/tour/screens/guest-invite";
import { GuestsScreen } from "@/components/tour/screens/guests";
import { HomeScreen } from "@/components/tour/screens/home";
import { LoginScreen } from "@/components/tour/screens/login";
import { PreviewScreen } from "@/components/tour/screens/preview";
import { ResponsesScreen } from "@/components/tour/screens/responses";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/**
 * Every mock screen a tour step can use, by id (TourScreen.id in lib/tour/types.ts).
 * To add a screen: build it in this folder (it gets ScreenProps), then list it here.
 */
export const SCREENS: Record<string, ComponentType<ScreenProps>> = {
  home: HomeScreen,
  login: LoginScreen,
  dashboard: DashboardScreen,
  design: DesignScreen,
  details: DetailsScreen,
  guests: GuestsScreen,
  preview: PreviewScreen,
  guestInvite: GuestInviteScreen,
  responses: ResponsesScreen,
  finish: FinishScreen,
};
