import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Bird, Menu, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function PublicNav() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
            <Bird className="h-6 w-6 text-white" />
          </div>
          <span className="font-heading text-xl font-bold text-foreground">BirdBrain</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-6">
          <Link 
            to="/encyclopedia" 
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Breed Encyclopedia
          </Link>
          <Link 
            to="/tips" 
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Tips & Help
          </Link>
          <Link 
            to="/auth" 
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Log In
          </Link>
          <Button asChild className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600">
            <Link to="/auth">Get Started Free</Link>
          </Button>
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden p-2"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Nav */}
      <div
        className={cn(
          "md:hidden overflow-hidden transition-all duration-300 ease-in-out",
          mobileOpen ? "max-h-64" : "max-h-0"
        )}
      >
        <div className="container mx-auto px-4 py-4 space-y-4 border-t">
          <Link 
            to="/encyclopedia" 
            className="block text-sm font-medium text-muted-foreground hover:text-foreground"
            onClick={() => setMobileOpen(false)}
          >
            Breed Encyclopedia
          </Link>
          <Link 
            to="/tips" 
            className="block text-sm font-medium text-muted-foreground hover:text-foreground"
            onClick={() => setMobileOpen(false)}
          >
            Tips & Help
          </Link>
          <Link 
            to="/auth" 
            className="block text-sm font-medium text-muted-foreground hover:text-foreground"
            onClick={() => setMobileOpen(false)}
          >
            Log In
          </Link>
          <Button asChild className="w-full bg-gradient-to-r from-amber-500 to-orange-500">
            <Link to="/auth" onClick={() => setMobileOpen(false)}>Get Started Free</Link>
          </Button>
        </div>
      </div>
    </nav>
  );
}
