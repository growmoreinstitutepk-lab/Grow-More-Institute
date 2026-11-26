import * as React from 'react';
import { GraduationCap } from 'lucide-react';
import { cn } from '@/lib/utils';

export function AcademyLogoMark({
  logoUrl,
  academyName,
  className,
  imgClassName,
  fallbackClassName,
}: {
  logoUrl?: string;
  academyName: string;
  className?: string;
  imgClassName?: string;
  fallbackClassName?: string;
}) {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const trimmed = (logoUrl ?? '').trim();
  const initials = React.useMemo(() => {
    const words = academyName.trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
    return (words[0]?.slice(0, 2) || 'GA').toUpperCase();
  }, [academyName]);

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden bg-white',
        className
      )}
    >
      {trimmed && !imgFailed ? (
        <img
          src={trimmed}
          alt={academyName}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={cn('h-full w-full object-cover', imgClassName)}
        />
      ) : (
        <div
          className={cn(
            'flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1E1B4B] to-[#4F46E5] text-white',
            fallbackClassName
          )}
          aria-label={academyName}
        >
          <GraduationCap className="h-1/2 w-1/2" aria-hidden="true" />
          <span className="sr-only">{initials}</span>
        </div>
      )}
    </div>
  );
}
