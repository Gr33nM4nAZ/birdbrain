import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, Printer, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useQRCodes, QRAssetType, QRCode } from '@/hooks/useQRCodes';

interface GenerateQRDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assetType: QRAssetType;
  assetId: string;
  defaultLabel?: string;
}

export function GenerateQRDialog({
  open,
  onOpenChange,
  assetType,
  assetId,
  defaultLabel,
}: GenerateQRDialogProps) {
  const { getOrCreateQRCode, getQRCodeUrl, loading } = useQRCodes();
  const [qrCode, setQRCode] = useState<QRCode | null>(null);
  const [label, setLabel] = useState(defaultLabel || '');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (open && !qrCode) {
      handleGenerate();
    }
  }, [open]);

  const handleGenerate = async () => {
    setGenerating(true);
    const code = await getOrCreateQRCode(assetType, assetId, label || defaultLabel);
    setQRCode(code);
    setGenerating(false);
  };

  const qrUrl = qrCode ? getQRCodeUrl(qrCode.code_data) : '';

  const handleDownload = () => {
    const svg = document.querySelector('#qr-dialog-svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    const displayLabel = qrCode?.label || label || assetType;

    // Make canvas taller to fit label + QR + instructions
    canvas.width = 400;
    canvas.height = 480;

    img.onload = () => {
      if (!ctx) return;
      
      // White background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw label at top
      ctx.fillStyle = '#333333';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(displayLabel, 200, 35);
      
      // Draw QR code (offset down for label)
      ctx.drawImage(img, 0, 50, 400, 400);
      
      // Draw instructions at bottom
      ctx.fillStyle = '#666666';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('Scan with BirdBrain app', 200, 465);
      
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `qr-${displayLabel.replace(/\s+/g, '-').toLowerCase()}.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const svg = document.querySelector('#qr-dialog-svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const displayLabel = qrCode?.label || label || assetType;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Print QR Code - ${displayLabel}</title>
          <style>
            body {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              font-family: system-ui, sans-serif;
            }
            .qr-container {
              text-align: center;
              padding: 24px;
              border: 2px dashed #ccc;
              border-radius: 8px;
            }
            .label {
              margin-top: 16px;
              font-size: 18px;
              font-weight: 600;
              color: #333;
            }
            .instructions {
              margin-top: 8px;
              font-size: 12px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="qr-container">
            ${svgData}
            <div class="label">${displayLabel}</div>
            <div class="instructions">Scan with BirdBrain app</div>
          </div>
          <script>
            window.onload = () => {
              window.print();
              window.close();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>QR Code</DialogTitle>
          <DialogDescription>
            Print this QR code and place it on your {assetType.toLowerCase().replace('_', ' ')} for quick scanning.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-6 py-4">
          {generating || loading ? (
            <div className="flex items-center gap-2 py-12">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>Generating QR code...</span>
            </div>
          ) : qrCode ? (
            <>
              <div className="bg-white p-4 rounded-lg shadow-sm border">
                <QRCodeSVG
                  id="qr-dialog-svg"
                  value={qrUrl}
                  size={200}
                  level="M"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#000000"
                />
              </div>

              <div className="w-full space-y-2">
                <Label htmlFor="qr-label">Label (optional)</Label>
                <Input
                  id="qr-label"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g., Coop A - Box 1"
                />
              </div>

              <div className="flex gap-3 w-full">
                <Button variant="outline" className="flex-1" onClick={handleDownload}>
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
                <Button className="flex-1" onClick={handlePrint}>
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
              </div>

              <p className="text-xs text-muted-foreground text-center">
                Tip: Laminate the printed QR code for durability in outdoor conditions.
              </p>
            </>
          ) : (
            <div className="py-8 text-muted-foreground">
              Failed to generate QR code. Please try again.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
