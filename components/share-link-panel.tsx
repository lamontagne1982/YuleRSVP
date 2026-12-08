import { ActionForm } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icons";
import { rotateShareLink, setShareLinkEnabled } from "@/app/cards/share-actions";

/**
 * v6.4: the card's one shareable invite link. Guests who open it confirm their
 * phone or email and land on their own invitation; anyone else can ask to be added.
 */
export function ShareLinkPanel({
  cardId,
  url,
  enabled,
  ready,
  needsName = false,
}: {
  needsName?: boolean;
  cardId: string;
  url: string | null;
  enabled: boolean;
  ready: boolean;
}) {
  return (
    <section id="invite-link" className="surface mt-8 scroll-mt-24 p-5 sm:p-6" data-testid="share-link-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <Icon name="link" className="h-5 w-5 text-berry" />
            Invite link
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            One link for a group chat or post. Guests confirm their phone or email and see their own invitation. Anyone
            not on your list can ask you to add them. Requests show up below for you to approve.
          </p>
        </div>
        {ready && !enabled && <span className="rounded-full bg-berry/10 px-3 py-1 text-xs font-semibold text-berry">Off</span>}
      </div>

      {!ready || !url ? (
        <p role="note" className="mt-4 rounded-2xl border border-gold/60 bg-parchment px-4 py-3 text-sm">
          Invite links are almost ready: the site&apos;s database needs its latest update (see UPDATE-6.4.md).
        </p>
      ) : (
        <>
          <div className={`mt-4 flex flex-col gap-2 sm:flex-row sm:items-center ${enabled ? "" : "opacity-50"}`}>
            <input
              readOnly
              value={url}
              aria-label="Invite link"
              className="input h-12 min-w-0 flex-1 text-[0.95rem] tracking-tight"
              data-testid="share-url"
            />
            {enabled && needsName && (
              <a href="#your-name" className="btn btn-outline h-12 shrink-0 px-5">Add your name to copy</a>
            )}
            {enabled && !needsName && (
              <CopyButton
                text={url}
                label="Copy invite link"
                toastMessage="Invite link copied"
                className="btn btn-pine h-12 shrink-0 px-5"
                iconClassName="h-4 w-4"
              />
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <ActionForm
              action={rotateShareLink}
              fields={{ card_id: cardId }}
              confirm="Make a new invite link? The current link will stop working for anyone who hasn't opened it yet."
              className="btn btn-outline btn-sm"
              pendingLabel="Making…"
            >
              <Icon name="refresh" className="h-3.5 w-3.5" />
              New link
            </ActionForm>
            <ActionForm
              action={setShareLinkEnabled}
              fields={{ card_id: cardId, enabled: enabled ? "0" : "1" }}
              confirm={enabled ? "Turn off the invite link? People who open it will see that it's off." : undefined}
              className="btn btn-outline btn-sm"
            >
              {enabled ? "Turn off link" : "Turn on link"}
            </ActionForm>
            <span className="text-xs text-muted">Email and text invites keep working either way.</span>
          </div>
        </>
      )}
    </section>
  );
}
