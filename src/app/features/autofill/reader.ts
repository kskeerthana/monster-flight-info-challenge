import { carrierCodes } from '../flight/carriers';
import { barcodeRegions } from './regions';
import { boardingPass, ticket, type Match } from './parser';

const scripts = new Map<string, Promise<void>>();
function load(file: string) {
  if (!scripts.has(file)) {
    scripts.set(file, new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/reader/' + file;
      if (file.endsWith('.mjs')) script.type = 'module';
      script.onload = () => resolve();
      script.onerror = () => { scripts.delete(file); reject(new Error('Reader unavailable')); };
      document.head.append(script);
    }));
  }
  return scripts.get(file)!;
}

type Frame = HTMLCanvasElement | HTMLVideoElement;
type Detector = { detect(image: Frame): Promise<{rawValue:string}[]> };
declare const BarcodeDetector: {
  new(options: {formats:string[]}): Detector;
  getSupportedFormats(): Promise<string[]>;
};
declare const ZXing: {
  MultiFormatReader: new() => {decode(bitmap:unknown): {getText():string}};
  RGBLuminanceSource: new(pixels:Uint8ClampedArray,w:number,h:number) => unknown;
  HybridBinarizer: new(source:unknown) => unknown;
  BinaryBitmap: new(binarizer:unknown) => unknown;
};
declare const Tesseract: {
  createWorker(lang:string, engine:number, options:object):Promise<{
    recognize(canvas:HTMLCanvasElement):Promise<{data:{text:string}}>;
    terminate():Promise<void>;
  }>;
};
interface PdfPage {
  getViewport(options:{scale:number}): {width:number;height:number};
  getTextContent():Promise<{items:{str?:string;hasEOL?:boolean}[]}>;
  render(options:object):{promise:Promise<void>};
}
declare const pdfjsLib: {
  GlobalWorkerOptions:{workerSrc:string};
  getDocument(options:object):{
    promise:Promise<{numPages:number;getPage(n:number):Promise<PdfPage>}>;
    destroy():Promise<void>;
  };
};

function canvas(width:number, height:number) {
  const output = document.createElement('canvas');
  const scale = Math.min(1, 2000 / Math.max(width,height));
  output.width = Math.round(width * scale);
  output.height = Math.round(height * scale);
  return output;
}

export async function scanner() {
  const formats = ['qr_code','pdf417','aztec','data_matrix'];
  let native: Detector | undefined;
  if (typeof BarcodeDetector !== 'undefined') {
    try {
      const supported = await BarcodeDetector.getSupportedFormats();
      const enabled = formats.filter(f => supported.includes(f));
      if (enabled.length) native = new BarcodeDetector({formats: enabled});
    } catch { /* Fall back to software decoding. */ }
  }
  let reader;
  try {
    await load('index.min.js');
    reader = new ZXing.MultiFormatReader();
  } catch {
    if (!native) throw new Error('Barcode scanner unavailable');
  }
  const fallback = reader;
  return async (frame:Frame):Promise<string[]> => {
    const results = await native?.detect(frame).catch(() => []);
    if (results?.some(item => boardingPass(item.rawValue).length)) return results.map(item => item.rawValue);
    if (!fallback) return [];
    const source = frame instanceof HTMLVideoElement ? canvas(frame.videoWidth,frame.videoHeight) : frame;
    if (source !== frame) source.getContext('2d')!.drawImage(frame,0,0,source.width,source.height);
    const {width,height} = source;
    const rgba = source.getContext('2d')!.getImageData(0,0,width,height).data;
    const gray = new Uint8ClampedArray(width*height);
    for (let i=0; i<gray.length; i++) gray[i] = (rgba[i*4]+2*rgba[i*4+1]+rgba[i*4+2])>>2;
    function decode(data:Uint8ClampedArray,w:number,h:number) {
      const pixels = new ZXing.RGBLuminanceSource(data,w,h);
      const bitmap = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(pixels));
      try { return fallback!.decode(bitmap).getText(); }
      catch { return ''; }
    }
    const full = decode(gray,width,height);
    if (boardingPass(full).length) return [full];
    if (frame instanceof HTMLVideoElement) return [];
    for (const region of barcodeRegions(gray,width,height)) {
      const {x,y,width:w,height:h} = region;
      const crop = new Uint8ClampedArray(w*h);
      for (let row=0;row<h;row++) {
        const start=(row+y)*width+x;
        crop.set(gray.subarray(start,start+w),row*w);
      }
      const code = decode(crop,w,h);
      if (boardingPass(code).length) return [code];
    }
    return [];
  };
}

async function extract(image:HTMLCanvasElement, text:string, signal:AbortSignal) {
  const codes = await scanner().then(read => read(image)).catch(() => []);
  signal.throwIfAborted();
  const known = ticket(text, codes, carrierCodes);
  if (known.length && known.every(item => item.date && item.time)) return known;
  try {
    await load('tesseract.min.js');
    signal.throwIfAborted();
    const worker = await Tesseract.createWorker('eng', 1, {
      workerPath:'/reader/worker.min.js', corePath:'/reader', langPath:'/reader',
      cacheMethod:'none', workerBlobURL:false
    });
    const stop = () => void worker.terminate();
    signal.addEventListener('abort',stop,{once:true});
    try {
      signal.throwIfAborted();
      const recognized = ticket((await worker.recognize(image)).data.text,codes,carrierCodes);
      if (!known.length) return recognized;
      return known.map(item => {
        const candidates = recognized.filter(other => other.flightNumber === item.flightNumber);
        if (candidates.length !== 1 || known.filter(other => other.flightNumber === item.flightNumber).length > 1) return item;
        return { ...candidates[0], ...item };
      });
    } finally {
      signal.removeEventListener('abort',stop);
      if (!signal.aborted) stop();
    }
  } catch { return known; }
}

export async function documentMatches(file:File, signal:AbortSignal):Promise<Match[]> {
  if (file.size > 10 * 1024 * 1024) throw new Error('File too large');
  if (['image/jpeg','image/png'].includes(file.type)) {
    const bitmap = await createImageBitmap(file);
    const image = canvas(bitmap.width,bitmap.height);
    image.getContext('2d')!.drawImage(bitmap,0,0,image.width,image.height);
    bitmap.close();
    return extract(image,'',signal);
  }
  if (file.type !== 'application/pdf') throw new Error('Unsupported format');
  await load('pdf.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/reader/pdf.worker.mjs';
  const task = pdfjsLib.getDocument({data:await file.arrayBuffer(), isEvalSupported:false,
    maxImageSize:16000000, enableXfa:false});
  try {
    const pdf = await task.promise;
    const matches:Match[] = [];
    for (let n=1; n<=Math.min(pdf.numPages,3); n++) {
      signal.throwIfAborted();
      const page = await pdf.getPage(n);
      const text = (await page.getTextContent()).items.map(i => (i.str ?? '') + (i.hasEOL ? '\n' : ' ')).join('');
      const {width,height} = page.getViewport({scale:1});
      const viewport = page.getViewport({scale:Math.min(2,2000/Math.max(width,height))});
      const image = canvas(viewport.width,viewport.height);
      await page.render({canvasContext:image.getContext('2d'),viewport}).promise;
      matches.push(...await extract(image,text,signal));
    }
    return matches;
  } finally { await task.destroy(); }
}
