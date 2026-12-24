import * as pdfjs from './vendor/pdf.min.mjs';
import {readPDF} from './intake.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
export const parseLocalPDF=(file,role)=>readPDF(file,role,pdfjs);
