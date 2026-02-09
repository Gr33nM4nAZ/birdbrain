import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, ClipboardList, Egg, Bird, MoreHorizontal } from 'lucide-react';
import { MoreSheet } from './MoreSheet';

const tabs = [
  { label: 'Home', icon: Home, path: '/dashboard', matchPaths: ['/dashboard', '/'] },
  { label: 'Duties', icon: ClipboardList, path: '/duties', matchPaths: ['/duties', '/duty-detail'] },
  { label: 'Eggs', icon: Egg, path: '/cartons', matchPaths: ['/cartons'] },
  { label: 'Flock', icon: Bird, path: '/birds', matchPaths: ['/birds'] },
];

export function BottomNav() {
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (matchPaths: string[]) => {
    return matchPaths.some(p => {
      if (p === '/') return location.pathname === '/';
      return location.pathname.startsWith(p);
    });
  };

  // Check if current path is in "More" (not in main tabs)
  const isMoreActive = !tabs.some(tab => isActive(tab.matchPaths));

  return (
    <>
      <nav className="fixed bottom-0 inset-x-0 z-50 bg-card border-t border-border pb-safe md:hidden">
        <div className="flex items-stretch">
          {tabs.map((tab) => {
            const active = isActive(tab.matchPaths);
            return (
              <Link
                key={tab.label}
                to={tab.path}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 pt-2.5 transition-colors ${
                  active 
                    ? 'text-primary' 
                    : 'text-muted-foreground'
                }`}
              >
                <tab.icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className={`text-[10px] leading-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </Link>
            );
          })}
          <button
            onClick={() => setMoreOpen(true)}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 pt-2.5 transition-colors ${
              isMoreActive || moreOpen
                ? 'text-primary' 
                : 'text-muted-foreground'
            }`}
          >
            <MoreHorizontal className={`h-5 w-5 ${isMoreActive ? 'stroke-[2.5]' : ''}`} />
            <span className={`text-[10px] leading-tight ${isMoreActive ? 'font-semibold' : 'font-medium'}`}>
              More
            </span>
          </button>
        </div>
      </nav>

      <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} />
    </>
  );
}
