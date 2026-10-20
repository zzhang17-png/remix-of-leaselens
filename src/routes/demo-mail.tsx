import { createFileRoute } from '@tanstack/react-router';
import { DemoMail } from '@/components/DemoToolsProvider';
export const Route=createFileRoute('/demo-mail')({head:()=>({meta:[{title:'Lease Lens Mail — Demo drafts'},{name:'description',content:'Review and edit locally saved apartment email drafts. No email is sent.'},{property:'og:title',content:'Lease Lens Mail — Demo drafts'},{property:'og:description',content:'Your internal demo mailbox for apartment questions.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:DemoMail});
