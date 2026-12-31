// Barcode rows have frequent light/dark transitions.
export function barcodeRegions(gray:Uint8ClampedArray, width:number, height:number) {
  const groups:{top:number;bottom:number;left:number;right:number}[] = [];
  for (let y=0; y<height; y++) {
    let transitions=0, left=width, right=0;
    const offset=y*width;
    for (let x=1; x<width; x++) {
      if ((gray[offset+x-1] < 128) === (gray[offset+x] < 128)) continue;
      transitions++;
      left=Math.min(x,left);
      right=x;
    }
    if (transitions < 18) continue;
    let group=groups.at(-1);
    if (!group || y-group.bottom > Math.max(4,width/60)) {
      group={top:y,bottom:y,left,right};
      groups.push(group);
    }
    group.bottom=y;
    group.left=Math.min(left,group.left);
    group.right=Math.max(right,group.right);
  }
  return groups.filter(r=>r.bottom-r.top>=32)
    .sort((a,b)=>(b.bottom-b.top)-(a.bottom-a.top)).slice(0,4)
    .map(r=>{
      const margin=Math.ceil((r.right-r.left)*0.09);
      const x=Math.max(0,r.left-margin), y=Math.max(0,r.top-margin);
      return {x,y,width:Math.min(width,r.right+margin)-x,height:Math.min(height,r.bottom+margin)-y};
    });
}
