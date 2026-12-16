import type { ComponentType } from "react";
import { CardPageScreen } from "@/components/tour/screens/card-page";
import { DashboardScreen } from "@/components/tour/screens/dashboard";
import { FinishScreen } from "@/components/tour/screens/finish";
import { GuestInviteScreen } from "@/components/tour/screens/guest-invite";
import { HomeScreen } from "@/components/tour/screens/home";
import { SignInScreen } from "@/components/tour/screens/login";
import { MailScreen } from "@/components/tour/screens/mail";
import { MessagesScreen } from "@/components/tour/screens/messages";
import { NewCardScreen } from "@/components/tour/screens/new-card";
import { ShareConfirmScreen } from "@/components/tour/screens/share-confirm";
import { GroupsScreen } from "@/components/tour/screens/v615";
import { AmazonResultsScreen, DropInInviteScreen, GiftGroupsScreen, GrabBagScreen, MomentPicksScreen, MomentTimesScreen } from "@/components/tour/screens/v616";
import { GiftIdeasScreen, OnlineHostScreen } from "@/components/tour/screens/v621";
import { HonoreeInviteScreen } from "@/components/tour/screens/v622";
import { GameRoomScreen } from "@/components/tour/screens/v623";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { FindInviteScreen, GuestContactsScreen, InvitedPartiesScreen } from "@/components/tour/screens/v620";
import { JoinWaysScreen, PartyTextScreen, PhoneDialScreen, RecipeSiteScreen } from "@/components/tour/screens/v613";
import { AmazonExampleScreen, CohostJoinScreen, CohostMailScreen, PartyMailScreen } from "@/components/tour/screens/v624";
import { HostCheckScreen, JoeGiftScreen, LobbyScreen, OwnInviteScreen, PartyDayScreen, RecipeAddScreen, RoomScreen, ShopScreen, StoreScreen } from "@/components/tour/screens/v611";

/**
 * Every screen a tour step can use, by id (TourScreen.id in lib/tour/types.ts).
 * To add a screen: build it in this folder (it gets ScreenProps), then list it here.
 */
export const SCREENS: Record<string, ComponentType<ScreenProps>> = {
  home: HomeScreen,
  signIn: SignInScreen,
  dashboard: DashboardScreen,
  newCard: NewCardScreen,
  cardPage: CardPageScreen,
  mail: MailScreen,
  guestInvite: GuestInviteScreen,
  messages: MessagesScreen,
  shareConfirm: ShareConfirmScreen,
  finish: FinishScreen,
  joeGift: JoeGiftScreen,
  shop: ShopScreen,
  store: StoreScreen,
  hostCheck: HostCheckScreen,
  ownInvite: OwnInviteScreen,
  partyDay: PartyDayScreen,
  lobby: LobbyScreen,
  room: RoomScreen,
  recipeAdd: RecipeAddScreen,
  recipeSite: RecipeSiteScreen,
  joinWays: JoinWaysScreen,
  partyMail: PartyMailScreen,
  partyText: PartyTextScreen,
  phoneDial: PhoneDialScreen,
  groups: GroupsScreen,
  momentTimes: MomentTimesScreen,
  momentPicks: MomentPicksScreen,
  grabBag: GrabBagScreen,
  amazonResults: AmazonResultsScreen,
  giftGroups: GiftGroupsScreen,
  dropInInvite: DropInInviteScreen,
  findInvite: FindInviteScreen,
  guestContacts: GuestContactsScreen,
  invitedParties: InvitedPartiesScreen,
  onlineHost: OnlineHostScreen,
  giftIdeas: GiftIdeasScreen,
  honoreeInvite: HonoreeInviteScreen,
  gameRoom: GameRoomScreen,
  cohostMail: CohostMailScreen,
  cohostJoin: CohostJoinScreen,
  amazonExample: AmazonExampleScreen,
};

/**
 * The color at the bottom of each screen. The page continues in this color under the
 * subtitle bar, so the space kept clear for it never shows as a stripe.
 */
export const SCREEN_BG: Record<string, string> = {
  home: "bg-cream",
  signIn:
    "bg-cream lg:bg-[linear-gradient(to_right,var(--color-pine-950)_51.22%,var(--color-cream)_51.22%)]",
  dashboard: "bg-cream-50",
  newCard: "bg-cream-50",
  cardPage: "bg-cream-50",
  mail: "bg-[#f4f1ea]",
  guestInvite: "bg-pine-950",
  messages: "bg-[#0e1f19]",
  shareConfirm: "bg-cream",
  finish: "bg-pine-950",
  joeGift: "bg-pine-950",
  shop: "bg-pine-950",
  store: "bg-[#f6f7f9]",
  hostCheck: "bg-cream-50",
  ownInvite: "bg-pine-950",
  partyDay: "bg-pine-950",
  lobby: "bg-pine-950",
  room: "bg-pine-950",
  recipeAdd: "bg-cream-50",
  recipeSite: "bg-[#eceae6]",
  joinWays: "bg-[#0d1b33]",
  partyMail: "bg-[#f4f1ea]",
  partyText: "bg-[#0e1f19]",
  phoneDial: "bg-[#08140f]",
  groups: "bg-cream-50",
  momentTimes: "bg-cream-50",
  momentPicks: "bg-pine-950",
  grabBag: "bg-pine-950",
  amazonResults: "bg-[#eceae6]",
  honoreeInvite: "bg-[#13294b]",
  gameRoom: "bg-pine-950",
  cohostMail: "bg-[#f4f1ea]",
  cohostJoin: "bg-cream",
  amazonExample: "bg-[#eaeded]",
  giftGroups: "bg-cream-50",
  dropInInvite: "bg-pine-950",
  findInvite: "bg-cream",
  guestContacts: "bg-cream-50",
  invitedParties: "bg-cream-50",
};
