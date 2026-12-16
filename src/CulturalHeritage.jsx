import { useState } from "react";

const collections = [
  {
    id: "iwo",
    title: "Iwo Anthem",
    subtitle: "A celebration of Iwo, its people and its heritage",
    lyrics: `Iwo o olodo oba
Ni’le odidere o
Okan saa niwa e gba o
Ire Iwo la n fe o
Ire Iwo la n fe o
Ewa omo Iwo o
Ewa ara ore wa
E je ka gbe’wo goke
Ire Iwo la n fe o
Ire Iwo la n fe o
N’ile ni loko lodo
Gbogbo aye ewa o
E je ka gbe’wo goke
Ire Iwo la n fe o
Ire Iwo la n fe o`
  },
  {
    id: "pledge",
    title: "Iwo Pledge (Ileri)",
    subtitle: "A pledge of commitment to Iwo",
    lyrics: `Mo se ileri fun Iwo Olodo Oba,
N’ile Odidere eye ire,
Pe lagbara Olodumare,
Iwo ko ni i t’oju mi baje,
Gbogbo ohun ti mo ba nilaye,
t’ile Odidere niwon nse,
emi ko je gbagbe Iwo Olodo oba,
ki Olorun ko ranmi lowo

Amin!`
  },
  {
    id: "oduduwa",
    title: "Oduduwa National Anthem",
    subtitle: "A tribute to Oodua identity, unity and progress",
    lyrics: `ISE WA FUN'LE WA
FUN ILE IBI WA
KA GBEGA (3x)
F'AYE RII

IGBAGBO WA NIPE
B'ATI BERU
LA B'OMO
KA S'ISE (3x)
KA J'OLA

ISOKAN
AT'OMINIRA
NI K'EJE
K'AMA LEPA
ITESIWAJU
F'OPO IRE
AT'OUN TO DARA

OMO OODUA DIDE
BOSI IPO ETO RE
IWO NI IMOLE
OGO ADULAWO`
  }
];

export default function CulturalHeritage({ onBack }) {
  const [selected, setSelected] = useState("iwo");
  const active = collections.find((item) => item.id === selected) || collections[0];

  return <section className="heritage-centre">
    <div className="heritage-centre-top">
      <button className="heritage-back" onClick={onBack}>← Back to dashboard</button>
      <span className="heritage-centre-kicker">IWO YOUTH COMMUNITY OF NIGERIA</span>
      <h1>Cultural Heritage Centre</h1>
      <p>Preserving the songs, pledges and shared heritage that connect our people.</p>
    </div>

    <div className="heritage-tabs" role="tablist" aria-label="Cultural collections">
      {collections.map((item) => <button
        key={item.id}
        role="tab"
        aria-selected={selected === item.id}
        className={selected === item.id ? "heritage-tab active" : "heritage-tab"}
        onClick={() => setSelected(item.id)}
      >{item.title}</button>)}
    </div>

    <article className="heritage-lyric-card">
      <div className="heritage-lyric-heading">
        <div><span className="heritage-centre-kicker">CULTURAL COLLECTION</span><h2>{active.title}</h2><p>{active.subtitle}</p></div>
        <span className="heritage-seal">I</span>
      </div>
      <div className="heritage-lyric-body">
        <pre>{active.lyrics}</pre>
      </div>
      <div className="heritage-audio-notice">
        <span className="heritage-audio-icon">♫</span>
        <div><strong>Official audio recording</strong><p>The recording will be published here after it has been uploaded and approved by the authorised IYCON team.</p></div>
        <span className="heritage-pending">Awaiting audio</span>
      </div>
    </article>

    <div className="heritage-centre-note">
      <strong>Respecting the original text</strong>
      <p>The lyrics are displayed as supplied. Any future corrections or approved versions should be confirmed by the appropriate IYCON authority before publication.</p>
    </div>
  </section>;
}
