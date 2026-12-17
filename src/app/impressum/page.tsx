import type { Metadata } from "next";
import { GermanOnlyNote, Prose } from "@/components/Prose";
import { IMPRESSUM as I } from "@/lib/config";

export const metadata: Metadata = { title: "Impressum" };

export default function Impressum() {
  return (
    <Prose>
      <GermanOnlyNote />
      <h1>Impressum</h1>
      <p><strong>{I.firma}</strong><br />{I.zusatz}<br />{I.strasse}<br />{I.ort}<br />{I.land}</p>
      {I.geschaeftsfuehrer && <p>Vertreten durch den Geschäftsführer: {I.geschaeftsfuehrer}</p>}
      {(I.registergericht || I.hrb) && <p>Registergericht: {I.registergericht}<br />Registernummer: {I.hrb}</p>}
      {I.ustId && <p>Umsatzsteuer-ID gemäß § 27a UStG: {I.ustId}</p>}
      {(I.email || I.telefon) && (
        <p>Kontakt:<br />{I.email && <>E-Mail: <a href={`mailto:${I.email}`}>{I.email}</a><br /></>}{I.telefon && <>Telefon: {I.telefon}</>}</p>
      )}
      <h2>Streitschlichtung</h2>
      <p>Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
      <h2>Hinweis</h2>
      <p>Playli ist ein unabhängiges Playlist-Netzwerk und steht in keiner Verbindung zu Spotify AB.</p>
    </Prose>
  );
}
