import React, { useRef, useEffect, useState } from 'react';

// This is an experimental browser API, so we need to declare it for TypeScript
declare global {
    interface Window {
        BarcodeDetector: any;
    }
}

interface BarcodeScannerProps {
    onScan: (value: string) => void;
    onClose: () => void;
}

const BarcodeScanner: React.FC<BarcodeScannerProps> = ({ onScan, onClose }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!('BarcodeDetector' in window)) {
            setError("Barcode scanning is not supported by your browser.");
            return;
        }

        let stream: MediaStream | null = null;
        let animationFrameId: number;
        const detector = new (window as any).BarcodeDetector({ formats: ['code_128', 'ean_13', 'qr_code', 'code_39'] });

        const setupCamera = async () => {
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: 'environment' }
                });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play();
                    detectBarcode();
                }
            } catch (err) {
                console.error(err);
                setError("Could not access the camera. Please grant permission in your browser settings.");
            }
        };

        const detectBarcode = async () => {
            if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
                try {
                    const barcodes = await detector.detect(videoRef.current);
                    if (barcodes.length > 0) {
                        onScan(barcodes[0].rawValue);
                        return; // Stop scanning once one is found
                    }
                } catch (err) {
                    // This can happen if the detector is not ready, just ignore
                    console.warn("Barcode detection failed for one frame:", err);
                }
            }
            animationFrameId = requestAnimationFrame(detectBarcode);
        };

        setupCamera();

        return () => {
            cancelAnimationFrame(animationFrameId);
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, [onScan]);

    return (
        <div className="relative w-full h-full bg-black rounded-lg overflow-hidden">
            {error ? (
                <div className="flex items-center justify-center h-full text-white p-4 text-center">
                    <p>{error}</p>
                </div>
            ) : (
                <>
                    <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="relative w-[80%] h-[50%]">
                            <div className="absolute inset-0 border-4 border-white rounded-lg shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"></div>
                            <div className="absolute top-1/2 left-0 w-full h-0.5 bg-red-500 animate-scan"></div>
                        </div>
                    </div>
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 text-white bg-black bg-opacity-50 px-3 py-1 rounded-md text-sm">
                        Position barcode inside the frame
                    </div>
                </>
            )}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
                 <button
                    onClick={onClose}
                    className="px-4 py-2 bg-white text-black font-semibold rounded-md hover:bg-gray-200"
                >
                    Cancel
                </button>
            </div>
        </div>
    );
};

export default BarcodeScanner;
