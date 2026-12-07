import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

const TAMANO_MAXIMO_ORIGINAL = 20 * 1024 * 1024;
const LADO_MAXIMO = 1800;

const leerDataUrl = (archivo: Blob): Promise<string> => new Promise((resolve, reject) => {
  const lector = new FileReader();
  lector.onerror = () => reject(new Error('IMAGEN_LECTURA_FALLIDA'));
  lector.onload = () => {
    if (typeof lector.result === 'string') resolve(lector.result);
    else reject(new Error('IMAGEN_LECTURA_FALLIDA'));
  };
  lector.readAsDataURL(archivo);
});

const crearCanvasJpeg = async (
  archivo: File,
): Promise<{ canvas: HTMLCanvasElement; nombre: string }> => {
  if (archivo.size > TAMANO_MAXIMO_ORIGINAL) throw new Error('IMAGEN_ORIGINAL_DEMASIADO_GRANDE');
  const esPdf = archivo.type === 'application/pdf' || /\.pdf$/i.test(archivo.name);
  const canvas = document.createElement('canvas');
  const contexto = canvas.getContext('2d');
  if (!contexto) throw new Error('IMAGEN_CANVAS_NO_DISPONIBLE');

  if (esPdf) {
    const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
    GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    const documento = await getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) }).promise;
    try {
      const pagina = await documento.getPage(1);
      const base = pagina.getViewport({ scale: 1 });
      const escala = Math.min(1, LADO_MAXIMO / Math.max(base.width, base.height));
      const viewport = pagina.getViewport({ scale: escala });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      contexto.fillStyle = '#ffffff';
      contexto.fillRect(0, 0, canvas.width, canvas.height);
      await pagina.render({ canvasContext: contexto, viewport }).promise;
    } finally {
      await documento.destroy();
    }
    return { canvas, nombre: archivo.name.replace(/\.pdf$/i, '') || 'factura' };
  }

  const extensionImagen = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(archivo.name);
  if (!archivo.type.startsWith('image/') && !extensionImagen) throw new Error('FORMATO_IMAGEN_INVALIDO');

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(archivo);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * escala));
    canvas.height = Math.max(1, Math.round(bitmap.height * escala));
    contexto.fillStyle = '#ffffff';
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
  } else {
    const url = URL.createObjectURL(archivo);
    try {
      const imagen = new Image();
      await new Promise<void>((resolve, reject) => {
        imagen.onload = () => resolve();
        imagen.onerror = () => reject(new Error('IMAGEN_LECTURA_FALLIDA'));
        imagen.src = url;
      });
      const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.naturalWidth, imagen.naturalHeight));
      canvas.width = Math.max(1, Math.round(imagen.naturalWidth * escala));
      canvas.height = Math.max(1, Math.round(imagen.naturalHeight * escala));
      contexto.fillStyle = '#ffffff';
      contexto.fillRect(0, 0, canvas.width, canvas.height);
      contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return { canvas, nombre: archivo.name.replace(/\.[^.]+$/, '') || 'factura' };
};

const convertirCanvasJpeg = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => {
    if (blob) resolve(blob);
    else reject(new Error('IMAGEN_CONVERSION_FALLIDA'));
  }, 'image/jpeg', 0.82);
});

export const convertirArchivoAJpeg = async (archivo: File): Promise<{ dataUrl: string; nombre: string }> => {
  const { canvas, nombre } = await crearCanvasJpeg(archivo);
  const jpeg = await convertirCanvasJpeg(canvas);
  if (jpeg.size > 10 * 1024 * 1024) throw new Error('IMAGEN_DEMASIADO_GRANDE');
  return {
    dataUrl: await leerDataUrl(jpeg),
    nombre: `${nombre}.jpg`,
  };
};
