import * as React from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { Button } from '@/components/ui/button';

export function PWAInstallButton({
  variant = 'header',
}: {
  variant?: 'header' | 'card';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = React.useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <Button
        type="button"
        size={variant === 'header' ? 'sm' : 'default'}
        variant={variant === 'header' ? 'outline' : 'primary'}
        onClick={() => {
          void install();
        }}
        className={
          variant === 'header'
            ? 'h-8 rounded-lg border-[#4F46E5]/30 bg-[#EEF2FF] px-2 sm:px-2.5 text-xs font-semibold text-[#1E1B4B] hover:bg-[#E0E7FF]'
            : undefined
        }
      >
        <Download className="h-3.5 w-3.5 text-[#4F46E5]" />
        <span className={variant === 'header' ? 'hidden sm:inline' : undefined}>Install App</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          type="button"
          size={variant === 'header' ? 'sm' : 'default'}
          variant="outline"
          onClick={() => setShowIOSGuide(true)}
          className="h-8 rounded-lg border-slate-200 px-2 sm:px-2.5 text-xs font-semibold text-[#1E1B4B]"
        >
          <Smartphone className="h-3.5 w-3.5 text-[#4F46E5]" />
          <span className={variant === 'header' ? 'hidden sm:inline' : undefined}>Install App</span>
        </Button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#25205B]/45 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
              <h3 className="font-display text-lg font-bold text-[#25205B]">
                Install on iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                1. Tap the <strong className="text-[#17233B]">Share</strong> button in Safari&apos;s
                toolbar.
                <br />
                2. Scroll down and tap{' '}
                <strong className="text-[#17233B]">Add to Home Screen</strong>.
              </p>
              <Button
                type="button"
                variant="primary"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full"
              >
                Got it
              </Button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
