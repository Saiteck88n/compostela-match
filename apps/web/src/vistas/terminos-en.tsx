import Link from "next/link";
import type { ReactNode } from "react";
import { responsableEn, type Seccion } from "@/components/PaginaLegal";
import { C } from "@/lib/tokens";

/**
 * Términos de uso en inglés: traducción de SECCIONES (Terminos.tsx), con el
 * mismo orden y los mismos puntos. Al cambiar una hay que cambiar la otra (lo
 * comprueba legal-en.test.ts).
 */

export const ENTRADILLA_EN: ReactNode = <p>The conditions for using Yagora, with no small print.</p>;

export const SECCIONES_EN: Seccion[] = [
  {
    titulo: "What Yagora is",
    contenido: (
      <p>
        A free app to find people to do the Camino de Santiago with, on foot or by bike. It is in a testing phase: it may
        change, fail or stop being available, and during this phase test data might be deleted.
      </p>
    ),
  },
  {
    titulo: "Who can use it",
    contenido: (
      <p>
        People aged 18 or over who accept these terms, the{" "}
        <Link href="/en/privacidad" style={{ color: C.sky }}>privacy policy</Link> and the{" "}
        <Link href="/en/normas" style={{ color: C.sky }}>community rules</Link>. One account per person.
      </p>
    ),
  },
  {
    titulo: "Your account and your content",
    contenido: (
      <>
        <p>
          You are responsible for what you post: photo, description and messages. They must be your own and follow the
          rules.
        </p>
        <p className="mt-2">
          Your content remains yours. You only give us permission to store it and show it within the app to the people it is
          meant for, for as long as you don’t delete it.
        </p>
      </>
    ),
  },
  {
    titulo: "Moderation",
    contenido: (
      <>
      <p>
        We review reports. We may hide profiles, delete content or close accounts that break the rules. If someone reports
        that a profile may belong to a minor, it is hidden immediately until it has been reviewed. If
        someone reports sexual or violent photos, they may be hidden until reviewed; if confirmed, we remove them.
        A profile is also hidden immediately if several different people who have been in contact with it report it.
      </p>
      <p className="mt-2">
        If we hide your profile or photos, we tell you in the app the reason, since when, and whether it was automatic or
        decided by a person. We do not tell you who reported you. If you disagree, you can appeal in the app within the
        following six months: a person reviews it and replies there. You can also go to court. If you report someone, your
        profile shows when it has been reviewed. Deliberately false reports break the rules.
      </p>
      </>
    ),
  },
  {
    titulo: "Meeting in person",
    contenido: (
      <p>
        We do not verify anyone’s identity or organise meetings. Each person decides who to walk with and is responsible for
        their own safety. Follow the advice in the rules: meet in public places, tell someone you trust who you are going
        with and, in an emergency, call 112.
      </p>
    ),
  },
  {
    titulo: "Links to other sites",
    contenido: (
      <p>
        The links for places to sleep and eat lead to Google Maps and Booking. They are third-party services with their own
        conditions, and we are not responsible for their content or for bookings made there.
      </p>
    ),
  },
  {
    titulo: "Closing your account",
    contenido: (
      <p>
        You can delete your account whenever you like from Profile → Your account. All your content is deleted, except for the
        copy of any messages of yours that someone else has reported, which is kept without your account for the time stated
        in the privacy policy.
      </p>
    ),
  },
  {
    titulo: "Changes and governing law",
    contenido: (
      <p>
        If we change these terms, we will let you know in the app before they apply. They are governed by Spanish law. If you
        are a consumer, you can bring a claim before the courts of the place where you live.
      </p>
    ),
  },
  {
    titulo: "Contact",
    contenido: <p>{responsableEn()}</p>,
  },
];
