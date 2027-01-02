import type { ReactNode } from "react";
import { responsableEn, type Seccion } from "@/components/PaginaLegal";

/**
 * Política de privacidad en inglés. Es la traducción de SECCIONES y
 * seccionCookies (Privacidad.tsx): mismo orden y mismos puntos. Al cambiar una
 * hay que cambiar la otra (lo comprueba legal-en.test.ts).
 */

export const ENTRADILLA_EN: ReactNode = (
  <p>
    A plain account of what data Yagora keeps, what for, and how you control it. If anything is unclear, write to us.
  </p>
);

export const SECCIONES_EN: Seccion[] = [
  {
    titulo: "Who is responsible",
    contenido: <p>{responsableEn()}</p>,
  },
  {
    titulo: "What data we keep",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>Your email, only to send you the sign-in code. It is never shown to anyone.</li>
        <li>
          Your profile: username, date of birth (to check that you are an adult), your photos, description, languages, how you
          walk, route, dates and stops.
        </li>
        <li>
          If you choose the spiritual motive and give your explicit consent, your beliefs. This is a specially protected
          kind of data: without that consent it is not stored, and you can withdraw it whenever you like.
        </li>
        <li>Who you chose to walk with or passed on, and your connections, messages, groups and the expenses you record in them.</li>
        <li>The stage you say you are on today, if you mark it (that day only).</li>
        <li>
          If you turn on “People nearby now”, your route and the approximate area you are in (6 hours), and how many times you
          have changed area in the last 24 hours, to prevent abuse.
        </li>
        <li>
          Your credential (stamped stages and the day) and your previous Caminos (route, dates and stages). Only you see
          them. You can delete previous Caminos one by one; everything is deleted with your account.
        </li>
        <li>Any blocks and reports you make, and a copy of the messages, or the group name and description, reported. If moderation hides your profile or photos: the reason, the decision and your appeal, up to one year after it is resolved if it is lifted; otherwise, while the account exists (the text of the appeal, one year).</li>
        <li>
          If you ask to verify your profile: a selfie making the gesture we ask for. Only you and our moderators see it;
          they compare it with your photo by hand (with no automatic facial recognition, so it is not biometric data). It
          is deleted once a decision is made; if nobody decides within 14 days, the request expires and the selfie is
          deleted. We keep the gesture, the result (verified or not) and the dates.
        </li>
        <li>What you accepted and when (community rules, terms and privacy).</li>
      </ul>
    ),
  },
  {
    titulo: "What for, and on what legal basis",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>
          Providing the service: showing you compatible pilgrims and groups, connecting and chatting. Basis: the contract
          you accept when you sign up (Art. 6(1)(b) GDPR).
        </li>
        <li>
          Keeping the community safe: moderating reports, hiding profiles and preventing abuse. Basis: our legitimate
          interest and that of other users (Art. 6(1)(f)).
        </li>
        <li>Your beliefs, only with your explicit consent (Art. 9(2)(a)).</li>
        <li>
          Verifying your profile (optional): your consent (Art. 6(1)(a)), which you can withdraw at any time by deleting
          your account or asking us; the badge is also removed when you change your photo.
        </li>
        <li>
          Finding people nearby (optional): your consent (Art. 6(1)(a)), which you give each time you turn it on and withdraw
          with “Remove” in Discover.
        </li>
      </ul>
    ),
  },
  {
    titulo: "Who sees what",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>
          People who are not yet your connection see your username, photos, description, languages, how you walk, your age
          range (not your exact age) and the week you start (not the day).
        </li>
        <li>
          If you choose “Walk together” with someone, that person can see your profile and that you want to walk with them, even if
          they have not chosen you or passed on you. If they say no, we don’t tell you.
        </li>
        <li>
          If someone reports you, our moderation team can see your profile photos, including the ones you had when you were reported, while they review the report.
          If it is about sexual or violent content, other people may stop seeing your photos until it is reviewed.
        </li>
        <li>
          Photos you uploaded and no longer use are deleted by the moderation team when they check the queue, after one day.
          To be able to delete them, they have access to those files.
        </li>
        <li>
          Your gender is not shown. If it is man or woman, we ask whether you want to appear when someone filters by it in
          Discover: you only appear if you say yes, and whoever finds you that way will know it. You can change this at any time in
          your profile. We also use it for “Women only”: whoever turns that on sees only women, so they can infer that you are one.
        </li>
        <li>Your connections also see your age and your dates. A connection expires 7 days after the trip.</li>
        <li>
          If you ask to join a group, its organiser also sees, while deciding: your route and where you start, the stops you
          like, where you prefer to sleep, how sociable you are, whether you are an early riser, whether your profile is
          verified and which month you joined Yagora.
        </li>
        <li>
          In a group, its members see your name and what you write. The group photo, if the organiser adds one, is only seen by
          its members (and by our team, if someone reports the group). In “Expenses” they also see what was recorded, who paid and
          each person’s share: these are only sums, with no bank details or money transfers. It also
          shows who adds or removes an expense. If you leave the group, your name stays on the expenses you were part of. They are
          deleted with the group; if you delete your account earlier, your name and what you wrote are removed and only the amounts
          stay, so that everyone else’s balances still add up.
        </li>
        <li>
          If a connection invites you to their group, you only join if you accept. If you say no, we don’t tell them. The
          invitation expires after 30 days and its record is deleted with the group.
        </li>
        <li>
          Nobody sees your email. Nor your position: if you tap “Where am I” on the map or turn on “Stamp automatically on
          arrival”, it is used only on your phone to centre the map, suggest your stage or stamp it when you reach its
          end. We neither store it nor send it: only the stage number is saved, just as when you mark it by hand.
        </li>
        <li>
          If you use “Start walking”, your phone uses its GPS to measure distance, time and pace until you pause or finish.
          In the installed app it continues with the screen off, with a visible notice if you allow notifications; in the browser, only while the page is open.
          Your position is neither stored nor sent: your phone keeps the kilometres and times of your last 60 walks until you
          delete them, sign out or delete your account. On Android, if you grant the permission, a floating
          window shows your stage and the names of people who have written to you on top of other apps, never the text. With
          the app lock on, no names are shown, and you can remove it whenever you like.
        </li>
        <li>
          If you use the “People nearby now” filter, your phone uses its GPS to work out which area of your route you are
          in (blocks of about 3 stages) and sends us only the route and the area number, never your position. Anyone who also
          has it on in the same area can find you. We do not tell them which area it is, but they can work out roughly where you are. You turn it on each time, it is
          removed when you remove the filter and stops being used after 6 hours; it is then deleted.
        </li>
        <li>
          If you mark the stage you are on today, only your connections see which stage it is. Everyone else
          sees how many people are on each stage, without names and only if there are 3 or more. It is deleted at the end of the day.
        </li>
        <li>
          If you turn on “Offline mode”, a copy of the app and of your data (profile, today’s stage, credential and
          meetups) is saved in your browser so you can see them without signal. That copy never leaves your device and is
          deleted when you turn the mode off or sign out.
        </li>
        <li>
          If you turn on the app lock with fingerprint, face or PIN, your phone does the checking. We neither receive nor
          store that data: the app only learns whether the phone recognised you.
        </li>
        <li>If you block someone, neither of you sees the other any more.</li>
      </ul>
    ),
  },
  {
    titulo: "What we don’t do",
    contenido: (
      <p>
        We don’t sell or give away your data, there is no advertising, and we don’t use tracking cookies or trackers. To
        know how many visits this public website gets (not the app) we use Cloudflare Web Analytics, which counts page
        views in aggregate, without cookies and without identifying you. Photos are stored without location data and can
        only be seen by other people through links that expire after 10 minutes.
      </p>
    ),
  },
  {
    titulo: "Who helps us provide it",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>Supabase: database, photos and sign-in, on servers in Ireland (European Union).</li>
        <li>
          Cloudflare: hosts the website and the web version of the app, manages the yagora.app domain, protects them from
          automated programs and measures visits to the public website in aggregate and without cookies (Web Analytics).
        </li>
        <li>Resend: sends the emails with the sign-in code.</li>
        <li>
          Map: the background is downloaded from OpenStreetMap or from our storage at Cloudflare (EU/US). Whoever serves
          it receives your IP address and the area of the map being viewed (if you tap “Where am I” near the route, the
          area you are in), not your exact position.
        </li>
        <li>
          Expo (650 Industries, USA), only in the mobile app: delivers updates. When you open the app it receives your IP
          address, a random identifier for that installation, the system and version, and, if an update fails, the
          technical error. It does not receive your name, your email or your profile.
        </li>
        <li>
          MET Norway (Norwegian Meteorological Institute): provides the weather forecast for your stage. It only receives
          the coordinates of the town where the stage ends, never yours.
        </li>
        <li>
          Notifications (only if you accept them; we offer them when you enter the app and you can turn them off at any time in
          Profile → Notifications): your browser’s notification service (Google,
          Apple, Mozilla or Microsoft) delivers the encrypted notification. We keep that service’s address for your device,
          its public keys, the language and the date until you turn notifications off, sign out or delete your account. If you
          sign back in on that device and had them on, they are turned on again. The notification says who is writing to you or which group, never the text of the message, and may be visible on the
          lock screen.
        </li>
      </ul>
    ),
  },
  {
    titulo: "Data outside the European Union",
    contenido: (
      <p>
        The database is in the European Union. Some providers (Cloudflare, Resend, Expo and the notification services) are US
        companies and may process data there. They do so with the safeguards the GDPR requires: the EU-US Data Privacy
        Framework or the European Commission’s standard contractual clauses.
      </p>
    ),
  },
  {
    titulo: "For how long",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>
          Your account and profile, until you delete them. If you go 6 months without opening the app, your profile stops
          appearing in Discover until you come back. We only keep the day of your last activity, not the time.
        </li>
        <li>Messages: deleted 30 days after the connection ends and, in any case, after 180 days.</li>
        <li>
          Groups and their chat: members can write until one month after the trip ends and read for three more months; then they
          are deleted. Groups without a date are deleted one year after they were created. Messages are deleted after 180 days in any case.
        </li>
        <li>
          Group photo: until the person who added it changes or removes it. If the group closes or the organiser changes, it
          stops being visible at once, and the file is deleted when that person next opens their groups or deletes their account, or
          when photos no longer in use are cleaned up.
        </li>
        <li>
          Feedback you send us from the app (“Send us your feedback”): two years, or until you delete your account. Only the
          Yagora team reads it. Basis: our legitimate interest in improving the service.
        </li>
        <li>
          Copies of reported messages and group texts: one year after the report is resolved, even if the person who wrote them has deleted
          their account. If the person who made the report deletes their account while photos are still to be reviewed, the report stays without their name or text. Which photos were reported: one year if they were not removed; if they were, for as long as the account exists, so they cannot be added again.
        </li>
        <li>
          If an account is suspended by moderation, or deleted while hidden, we keep an irreversible fingerprint of its email (not the email itself)
          so that it cannot sign up again without review. Basis: our legitimate interest in protecting the community.
        </li>
      </ul>
    ),
  },
  {
    titulo: "Your rights",
    contenido: (
      <>
        <p>In your profile, under “Your account”, you can do this yourself at any time:</p>
        <ul className="list-disc pl-5 space-y-1 mt-1">
          <li>Download all your data (access and portability).</li>
          <li>Change your profile (rectification) or hide from Discover.</li>
          <li>Withdraw your consent regarding your beliefs.</li>
          <li>Delete your account and everything in it (erasure).</li>
        </ul>
        <p className="mt-2">
          To object to a use of your data or ask us to restrict it, write to privacidad@yagora.app; we reply within one month
          at most. If you are not happy with our reply, you can complain to the Spanish Data Protection Agency (aepd.es).
        </p>
      </>
    ),
  },
  {
    titulo: "Minors",
    contenido: <p>Yagora is only for people aged 18 or over. Age is checked using the date of birth.</p>,
  },
];

/** `boton`: el de cambiar la elección de cookies. */
export function seccionCookiesEn(boton: ReactNode): Seccion {
  return {
    id: "cookies",
    titulo: "Cookies and data on your device",
    contenido: (
      <>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Necessary cookie: “cf_clearance”, from Cloudflare. It tells people apart from the automated programs that attack
            websites. It is set on www.yagora.app and yagora.app and lasts up to one year. It is strictly necessary for
            security, so no permission is needed (Art. 22.2 of the Spanish LSSI act). Basis: our legitimate interest in
            protecting the service (Art. 6(1)(f) GDPR).
          </li>
          <li>
            Optional cookies (measuring visits with cookies, advertising): none. If we ever add any, we will explain it here,
            ask you again and only use them if you accept.
          </li>
          <li>
            Your answer to the cookie notice: kept only in your browser for one year, so we don’t ask you on every visit.
          </li>
          <li>
            The app keeps on your device what it needs to work: your session (until you sign out), the language, the packing
            list, the notices you have already seen, your settings and, if you arrive through an invitation link, its code
            (valid for one day). If you turn on “Offline mode”, also a copy of the app and of your data (see “Who sees what”).
            Anything without a time limit stays until you delete it.
          </li>
          <li>
            The mobile app also keeps a random identifier for that installation, which Expo uses to deliver updates. It stays
            until you clear the app’s data or uninstall it.
          </li>
          <li>
            When you ask for the sign-in code, Cloudflare Turnstile checks that you are not an automated program. To do so it
            receives technical data from your browser and your IP address.
          </li>
        </ul>
        <p className="mt-2">
          You can delete all of this whenever you like in your browser settings (or by clearing the app’s data, if you have it
          installed); you will then need to sign in to the app again.
        </p>
        {boton}
      </>
    ),
  };
}
