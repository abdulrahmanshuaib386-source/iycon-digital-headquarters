import { useMemo } from "react";

const STATES = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];
const OSUN_LGAS = ["Atakunmosa East","Atakunmosa West","Aiyedaade","Aiyedire","Boluwaduro","Boripe","Ede North","Ede South","Ife Central","Ife East","Ife North","Ife South","Egbedore","Ejigbo","Ifedayo","Ifelodun","Ila","Ilesa East","Ilesa West","Irepodun","Irewole","Isokan","Iwo","Obokun","Odo Otin","Ola Oluwa","Olorunda","Oriade","Orolu","Osogbo"];
const IWO_LOCALITIES = ["Adeeke","Adewale","Agberire","Akinlalu","Anlugbua","Isale Oba","Isale Oja","Molete","Oke Adan","Oke Afo","Oke Oba","Oke-Oba","Oluwo","Other / Not listed"];

export default function LocationSelector({ value = {}, onChange }) {
  const lgas = useMemo(() => value.state === "Osun" ? OSUN_LGAS : [], [value.state]);
  const localities = value.state === "Osun" && value.lga === "Iwo" ? IWO_LOCALITIES : [];
  const update = (key, val) => onChange({ ...value, [key]: val, ...(key === "state" ? { lga: "", locality: "" } : {}), ...(key === "lga" ? { locality: "" } : {}) });
  return <div className="iy-location-grid">
    <label>State of residence<select value={value.state || ""} onChange={e=>update("state",e.target.value)} required><option value="">Choose state</option>{STATES.map(s=><option key={s}>{s}</option>)}</select></label>
    <label>Local Government Area{value.state === "Osun" ? <select value={value.lga || ""} onChange={e=>update("lga",e.target.value)} required><option value="">Choose LGA</option>{lgas.map(x=><option key={x}>{x}</option>)}</select> : <input value={value.lga || ""} onChange={e=>update("lga",e.target.value)} placeholder="Enter your LGA" required />}</label>
    <label className="iy-location-wide">Locality / Community{localities.length ? <select value={value.locality || ""} onChange={e=>update("locality",e.target.value)} required><option value="">Choose locality in Iwo</option>{localities.map(x=><option key={x}>{x}</option>)}</select> : <input value={value.locality || ""} onChange={e=>update("locality",e.target.value)} placeholder="Enter your locality or community" required />}</label>
  </div>;
}
