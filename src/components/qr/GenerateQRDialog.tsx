import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Download, Printer, Loader2, FileText, Egg, Copy, Check, ExternalLink } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import jsPDF from 'jspdf';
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

const SCAN_INSTRUCTION = 'Scan with BirdBrain.site app';

export function GenerateQRDialog({
  open,
  onOpenChange,
  assetType,
  assetId,
  defaultLabel,
}: GenerateQRDialogProps) {
  const navigate = useNavigate();
  const { getOrCreateQRCode, getQRCodeUrl, loading } = useQRCodes();
  const [qrCode, setQRCode] = useState<QRCode | null>(null);
  const [label, setLabel] = useState(defaultLabel || '');
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && !qrCode) {
      handleGenerate();
    }
  }, [open]);

  useEffect(() => {
    if (defaultLabel) {
      setLabel(defaultLabel);
    }
  }, [defaultLabel]);

  const handleGenerate = async () => {
    setGenerating(true);
    const code = await getOrCreateQRCode(assetType, assetId, label || defaultLabel);
    setQRCode(code);
    setGenerating(false);
  };

  const qrUrl = qrCode ? getQRCodeUrl(qrCode.code_data) : '';
  const displayLabel = qrCode?.label || label || assetType;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      toast({ title: 'Link copied!' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: 'Failed to copy', variant: 'destructive' });
    }
  };

  const handleOpenLink = () => {
    // Extract the path from the full URL (e.g., /scan/bb-xxx)
    const path = qrUrl.replace('https://birdbrain.site', '');
    navigate(path);
    onOpenChange(false);
  };

  // Get appropriate button label based on asset type
  const getActionLabel = () => {
    switch (assetType) {
      case 'EGG_COLLECTION':
        return 'Open Egg Collection';
      case 'HOUSING':
        return 'Open Housing';
      case 'FEED_STATION':
      case 'WATER_STATION':
        return 'Open Station';
      default:
        return 'Open Link';
    }
  };

  // Get appropriate icon based on asset type
  const ActionIcon = assetType === 'EGG_COLLECTION' ? Egg : ExternalLink;

  const handleDownloadPNG = () => {
    const svg = document.querySelector('#qr-dialog-svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    canvas.width = 400;
    canvas.height = 480;

    img.onload = () => {
      if (!ctx) return;
      
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      ctx.fillStyle = '#333333';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(displayLabel, 200, 35);
      
      ctx.drawImage(img, 0, 50, 400, 400);
      
      ctx.fillStyle = '#666666';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(SCAN_INSTRUCTION, 200, 465);
      
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `qr-${displayLabel.replace(/\s+/g, '-').toLowerCase()}.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
  };

  const handleDownloadPDF = () => {
    const svg = document.querySelector('#qr-dialog-svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    canvas.width = 400;
    canvas.height = 400;

    img.onload = () => {
      if (!ctx) return;
      
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, 400, 400);
      
      const imgData = canvas.toDataURL('image/png');
      
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const qrSize = 80;
      const xPos = (pageWidth - qrSize) / 2;
      
      // Add label at top
      pdf.setFontSize(18);
      pdf.setFont('helvetica', 'bold');
      pdf.text(displayLabel, pageWidth / 2, 30, { align: 'center' });
      
      // Add QR code
      pdf.addImage(imgData, 'PNG', xPos, 40, qrSize, qrSize);
      
      // Add instruction below
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(100);
      pdf.text(SCAN_INSTRUCTION, pageWidth / 2, 130, { align: 'center' });
      
      // Add dashed border around content
      pdf.setDrawColor(200);
      pdf.setLineDashPattern([3, 3], 0);
      pdf.rect(xPos - 15, 15, qrSize + 30, 125, 'S');
      
      pdf.save(`qr-${displayLabel.replace(/\s+/g, '-').toLowerCase()}.pdf`);
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const svg = document.querySelector('#qr-dialog-svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);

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
            <div class="instructions">${SCAN_INSTRUCTION}</div>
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
            {qrCode ? 
              'Your QR code is ready. Download or print it for your station.' :
              `Generate a QR code for your ${assetType.toLowerCase().replace('_', ' ')}.`
            }
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-4 max-h-[70vh] overflow-y-auto px-1">
          {generating || loading ? (
            <div className="flex items-center gap-2 py-12">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>Loading QR code...</span>
            </div>
          ) : qrCode ? (
            <>
              <div className="bg-white p-4 rounded-lg shadow-sm border w-fit mx-auto">
                <QRCodeSVG
                  id="qr-dialog-svg"
                  value={qrUrl}
                  size={180}
                  level="M"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#000000"
                  className="w-full h-auto max-w-[180px]"
                />
              </div>
              
              <p className="font-medium text-lg text-center">{displayLabel}</p>

              <p className="text-sm text-muted-foreground text-center">
                {SCAN_INSTRUCTION}
              </p>

              {/* Direct Link Section */}
              <div className="w-full space-y-3 pt-2">
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">
                      Or click to open
                    </span>
                  </div>
                </div>

                <Button 
                  onClick={handleOpenLink}
                  className="w-full"
                  size="lg"
                >
                  <ActionIcon className="h-4 w-4 mr-2" />
                  {getActionLabel()}
                </Button>

                <div className="flex items-center gap-2 bg-muted/50 rounded-md px-3 py-2">
                  <code className="flex-1 text-xs truncate text-muted-foreground">
                    {qrUrl}
                  </code>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={handleCopyLink}
                    className="shrink-0"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="w-full space-y-2">
                <Label htmlFor="qr-label">Label</Label>
                <Input
                  id="qr-label"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g., Coop A - Feeder"
                  disabled
                />
                <p className="text-xs text-muted-foreground">
                  Label is set when the QR code is first created.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 w-full justify-center">
                <Button variant="outline" onClick={handleDownloadPNG}>
                  <Download className="h-4 w-4 mr-2" />
                  PNG
                </Button>
                <Button variant="outline" onClick={handleDownloadPDF}>
                  <FileText className="h-4 w-4 mr-2" />
                  PDF
                </Button>
                <Button onClick={handlePrint}>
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
              Failed to load QR code. Please try again.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
