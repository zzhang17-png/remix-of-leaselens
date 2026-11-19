import { createFileRoute } from '@tanstack/react-router';
import { DemoMailPanel } from '@/components/DemoMailPanel';
export const Route=createFileRoute('/demo-mail')({validateSearch:(search:Record<string,unknown>):{unitId?:string}=>typeof search['unitId']==='string'?{unitId:search['unitId']}:{},component:MailPage,head:()=>({meta:[{title:'Lease Lens Mail — Reviewed Gmail inquiries'},{name:'description',content:'Review apartment inquiries, confirm Gmail sends and retrieve original replies only within saved LeaseLens conversations.'},{property:'og:title',content:'Lease Lens Mail — Reviewed Gmail inquiries'},{property:'og:description',content:'Confirmed Gmail inquiries and original replies, separated from simulated conversations.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]})});

function MailPage(){const {unitId}=Route.useSearch();return <DemoMailPanel propertyUnitId={unitId}/>;}
