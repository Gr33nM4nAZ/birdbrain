import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useFarm } from '@/hooks/useFarm';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useLocationBreedColors, getGuessedSource } from '@/hooks/useLocationBreedColors';
import { useElevenLabsVoice } from '@/hooks/useElevenLabsVoice';
import { useEggVoiceCommands, EggDestination, VoiceAction } from '@/hooks/useEggVoiceCommands';
import { useAIParser, AIEggCommand } from '@/hooks/useAIParser';
import { useSmartModeAccess } from '@/hooks/useSmartModeAccess';
import { useSubscription } from '@/hooks/useSubscription';
import { useAudioFeedback } from '@/hooks/useAudioFeedback';
import { useVoiceReadback } from '@/hooks/useVoiceReadback';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useNestingBoxPhonetics, findBoxByPhonetic } from '@/hooks/useNestingBoxPhonetics';
import { useCartonManagement, Carton } from '@/hooks/useCartonManagement';
import { useEggCollection, StagedEgg } from '@/hooks/useEggCollection';
import { useVoiceTrainingLogger } from '@/hooks/useVoiceTrainingLogger';
import { useCartonEggs } from '@/hooks/useCartonEggs';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { 
  ArrowLeft, Trophy, CheckCircle2, Egg, Plus, Package,
  Sparkles, MessageSquare, X, ChevronDown, Bird, FlameKindling,
  Mic, MicOff, Loader2, ShoppingCart, Home, Trash2, Zap, Info, QrCode
} from 'lucide-react';
import { GenerateQRDialog } from '@/components/qr/GenerateQRDialog';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Link } from 'react-router-dom';
import { EggIcon } from '@/components/EggIcon';
import { PointsEarned } from '@/components/duties/PointsEarned';
import { ElevenLabsBadge } from '@/components/ElevenLabsBadge';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import confetti from 'canvas-confetti';
import { cn } from '@/lib/utils';
interface DutyDetail {
  id: string;
  duty_id: string;
  scheduled_for_date: string;
  status: string;
  notes: string | null;
  started_at: string | null;
  related_housing_id?: string | null;
  related_flock_id?: string | null;
  farm_duty: {
    custom_name: string | null;
    description: string | null;
    point_value: number | null;
    global_duty_template: {
      template_name: string;
    } | null;
  };
}

interface EggCollectionModeProps {
  duty: DutyDetail;
  housingId?: string | null;
  flockId?: string | null;
  nestingBoxId?: string | null;
  onComplete: () => void;
}

interface NestingBox {
  id: string;
  name_or_number: string;
  housing_id: string;
  housing?: { name: string };
}

// Carton type imported from useCartonManagement

interface CollectedEgg {
  id: string;
  shell_color: string;
  carton_id: string;
  nesting_box_id: string | null;
  bird_id: string | null;
  collected_at: string;
  guessed_farm_breed_id?: string | null;
  guessed_bird_id?: string | null;
  carton_slot_number?: number | null;
}

interface LayerBird {
  id: string;
  display_name: string | null;
  leg_band_id: string | null;
  farm_breed: {
    local_name: string | null;
    egg_shell_color: string | null;
    global_breed?: {
      common_name: string;
      egg_shell_color: string | null;
    } | null;
  };
}

// StagedEgg type imported from useEggCollection

// Fallback colors when no location-specific birds are found
const FALLBACK_COLORS = ['Brown', 'White', 'Cream', 'Blue', 'Green', 'Olive'];
const ALL_COLORS = ['White', 'Cream', 'Brown', 'Light Brown', 'Dark Brown', 'Blue', 'Blue-Green', 'Green', 'Olive', 'Pink-Tinted', 'Speckled'];

export function EggCollectionMode({ duty, housingId, flockId, nestingBoxId, onComplete }: EggCollectionModeProps) {
  const navigate = useNavigate();
  const { currentFarm } = useFarm();
  const { user } = useAuth();
  const { toast } = useToast();

  // Use the new hook for dynamic colors from location
  const { colorBreedMap, dynamicColors, loading: colorsLoading } = useLocationBreedColors(
    currentFarm?.id,
    housingId || duty.related_housing_id,
    flockId || duty.related_flock_id
  );

  // Shared hooks for carton/egg management
  const { 
    cartons, setCartons, fetchCartons: fetchCartonsFromHook, 
    createCarton: createCartonFromHook 
  } = useCartonManagement(currentFarm?.id);
  const { confirmAndSave, removeEgg: removeEggShared, refetchEggs } = useEggCollection(currentFarm?.id);
  const { getCartonEggs, getCartonCount, refetch: refetchCartonEggs } = useCartonEggs(currentFarm?.id);

  const [nestingBoxes, setNestingBoxes] = useState<NestingBox[]>([]);
  const [eggs, setEggs] = useState<CollectedEgg[]>([]);
  const [sessionEggs, setSessionEggs] = useState<CollectedEgg[]>([]);
  const [selectedBox, setSelectedBox] = useState<NestingBox | null>(null);
  const [activeCarton, setActiveCarton] = useState<Carton | null>(null);
  const [notes, setNotes] = useState(duty.notes || '');
  const [showPointsAnimation, setShowPointsAnimation] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [animatingEgg, setAnimatingEgg] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [lastCollectTime, setLastCollectTime] = useState<number | null>(null);
  
  // STAGED EGGS - local collection before confirmation
  const [stagedEggs, setStagedEggs] = useState<StagedEgg[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);
  
  // REF for staged eggs to avoid stale closure in voice handler
  const stagedEggsRef = useRef<StagedEgg[]>([]);
  const pendingConfirmationRef = useRef(false);
  
  // Advanced mode state
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [layerBirds, setLayerBirds] = useState<LayerBird[]>([]);
  const [selectedBird, setSelectedBird] = useState<LayerBird | null>(null);
  
  // Destination now comes from active carton - no separate state needed
  
  // Egg size and weight for advanced options
  const [eggSize, setEggSize] = useState<string>('Large');
  const [weightG, setWeightG] = useState<string>('');
  
  // QR Code generation dialogs
  const [showHousingQR, setShowHousingQR] = useState(false);
  const [housingName, setHousingName] = useState<string>('Coop');

  const points = duty.farm_duty.point_value || 1;
  const name = duty.farm_duty.custom_name || duty.farm_duty.global_duty_template?.template_name || 'Egg Collection';

  // Determine which colors to show - DYNAMIC from location breeds, with fallback
  const displayColors = dynamicColors.length > 0 ? dynamicColors : FALLBACK_COLORS;
  const quickColors = showAllColors ? ALL_COLORS : displayColors.slice(0, 6);

  // Phonetic mappings for nesting box voice recognition
  const phoneticMappings = useNestingBoxPhonetics(nestingBoxes);

  // Voice commands hook - local (fast) parser
  const { parseTranscript } = useEggVoiceCommands(quickColors);
  
  // Get nesting box names for AI context
  const boxNames = nestingBoxes.map(b => b.name_or_number);
  
  // AI-powered parser with credit system (now using Lovable AI)
  const { parseWithAI, isLoading: isAIParsing } = useAIParser({
    onError: (error) => toast({ variant: 'destructive', title: 'AI Parse Error', description: error }),
  });
  const { isFoundingMember, isAlphaFoundingMember, isFreeTier } = useSubscription();
  const { canUseSmartMode, hasRemainingCommands, usedThisMonth, monthlyLimit, remaining, consumeCommand, hasSmartModeSubscription, startCheckout, openCustomerPortal, actionLoading } = useSmartModeAccess();
  
  // Audio feedback for hands-free experience
  const { play: playAudio } = useAudioFeedback();
  
  // TTS voice readback for confirmation (hybrid: browser default, ElevenLabs premium)
  const { speakConfirmation, stopSpeaking, isSpeaking, voiceMode, setVoiceMode } = useVoiceReadback();
  
  // Offline sync for collecting eggs without internet
  const { 
    isOnline, 
    pendingCount, 
    isSyncing, 
    storeOfflineEggs, 
    syncPendingEggs 
  } = useOfflineSync();
  
  // Voice parsing mode: 'local' (Quick Mode) or 'ai' (Smart Mode)
  const [parseMode, setParseMode] = useState<'local' | 'ai'>('local');
  
  // Voice training logger for ML data collection
  const { logParsedCommand, logConfirmation, logCancellation, resetSession } = useVoiceTrainingLogger();
  
  // Can use AI parsing? Everyone gets 10 free/month, Founding = unlimited
  const canUseAI = canUseSmartMode;
  const hasCreditsForAI = hasRemainingCommands;

  // Voice transcript buffer for debounced processing
  const transcriptBufferRef = useRef<string[]>([]);
  const processTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // Refs for audio and mic control from voice commands
  const playAudioRef = useRef(playAudio);
  const startListeningRef = useRef<(() => Promise<void>) | null>(null);
  const stopListeningRef = useRef<(() => void) | null>(null);
  const speakConfirmationRef = useRef(speakConfirmation);
  const stopSpeakingRef = useRef(stopSpeaking);

  // Keep TTS refs updated
  useEffect(() => {
    speakConfirmationRef.current = speakConfirmation;
    stopSpeakingRef.current = stopSpeaking;
  }, [speakConfirmation, stopSpeaking]);

  // Build TTS readback text from staged eggs
  const buildReadbackText = useCallback((): string => {
    const eggs = stagedEggsRef.current;
    if (eggs.length === 0) return '';

    // Group by color
    const colorCounts: Record<string, number> = {};
    for (const egg of eggs) {
      colorCounts[egg.shell_color] = (colorCounts[egg.shell_color] || 0) + 1;
    }

    const colorParts = Object.entries(colorCounts).map(
      ([color, count]) => `${count} ${color.toLowerCase()}`
    );
    const eggSummary = colorParts.length === 1
      ? `${colorParts[0]} egg${Object.values(colorCounts)[0] > 1 ? 's' : ''}`
      : colorParts.slice(0, -1).join(', ') + ' and ' + colorParts[colorParts.length - 1] + ' eggs';

    const boxPart = selectedBox ? ` from nesting box ${selectedBox.name_or_number}` : '';
    const cartonPart = activeCarton ? ` going into ${activeCarton.carton_number}` : '';
    const destPart = activeCarton
      ? ` which is set for ${activeCarton.destination === 'incubation' ? 'incubation' : activeCarton.destination === 'farm_consumption' ? 'farm use' : 'sale'}`
      : '';

    return `We got ${eggSummary}${boxPart}${cartonPart}${destPart}. Would you like me to save?`;
  }, [selectedBox, activeCarton]);

  // Trigger TTS readback then wait for confirmation
  const triggerReadbackConfirmation = useCallback(async () => {
    const text = buildReadbackText();
    console.log('[EggCollection] triggerReadbackConfirmation called, text:', text);
    if (!text) {
      console.warn('[EggCollection] No readback text - staged eggs may be empty');
      return;
    }

    playAudioRef.current('readback');
    setPendingConfirmation(true);

    // Speak the confirmation - user can interrupt
    // If TTS fails, fall back to a toast so the user can still confirm
    try {
      await speakConfirmationRef.current(text);
    } catch (err) {
      console.error('[EggCollection] TTS readback failed:', err);
      toast({ title: '🔊 Confirm Save', description: text, duration: 8000 });
    }
  }, [buildReadbackText, toast]);

  // Helper to find and select a nesting box by name/number
  const selectBoxByName = useCallback((boxName: string) => {
    // First try phonetic matching for better voice recognition
    const phoneticMatch = findBoxByPhonetic(nestingBoxes, phoneticMappings, boxName);
    if (phoneticMatch) {
      // Find the full box object from our state to ensure type compatibility
      const fullBox = nestingBoxes.find(b => b.id === phoneticMatch.id);
      if (fullBox) {
        setSelectedBox(fullBox);
        toast({ title: `📦 Selected ${fullBox.name_or_number}` });
        return true;
      }
    }
    
    // Fallback to simple string matching
    const box = nestingBoxes.find(b => 
      b.name_or_number === boxName ||
      b.name_or_number.toLowerCase() === boxName.toLowerCase() ||
      b.name_or_number.toLowerCase().includes(boxName.toLowerCase()) ||
      boxName.toLowerCase().includes(b.name_or_number.toLowerCase())
    );
    if (box) {
      setSelectedBox(box);
      toast({ title: `📦 Selected ${box.name_or_number}` });
      return true;
    }
    return false;
  }, [nestingBoxes, phoneticMappings, toast]);

  // Helper to process AI commands (handles all action types)
  const processAICommands = useCallback((commands: AIEggCommand[]) => {
    let totalCollected = 0;
    let confirmedSave = false;
    let cancelled = false;
    let micOn = false;
    let micOff = false;
    let micRefresh = false;
    
    for (const cmd of commands) {
      switch (cmd.action) {
        case 'collect':
          // Handle nesting box selection if provided with collect command
          if (cmd.nesting_box) {
            selectBoxByName(cmd.nesting_box);
          }
          // Stage the eggs (destination comes from active carton)
          if (cmd.color) {
            const count = cmd.count || 1;
            for (let i = 0; i < count; i++) {
              stageEggRef.current?.(cmd.color);
              totalCollected++;
            }
          }
          break;
          
        case 'set_box':
          if (cmd.nesting_box) {
            selectBoxByName(cmd.nesting_box);
          }
          break;
          
        case 'confirm':
          // Trigger save via the exposed function
          confirmedSave = true;
          break;
          
        case 'cancel':
          cancelled = true;
          break;
          
        case 'mic_on':
          micOn = true;
          break;
          
        case 'mic_off':
          micOff = true;
          break;
          
        case 'mic_refresh':
          micRefresh = true;
          break;
          
        case 'query':
          // For now, just acknowledge queries - future: actually answer them
          toast({ 
            title: '❓ Query detected', 
            description: cmd.query || 'Queries coming soon!' 
          });
          break;
      }
    }
    
    return { totalCollected, confirmedSave, cancelled, micOn, micOff, micRefresh };
  }, [selectBoxByName, toast]);

  // Keep stagedEggsRef synced with state (fixes stale closure bug)
  useEffect(() => {
    stagedEggsRef.current = stagedEggs;
  }, [stagedEggs]);

  useEffect(() => {
    pendingConfirmationRef.current = pendingConfirmation;
  }, [pendingConfirmation]);

  // Helper to process local commands - now handles ALL command types
  const processLocalCommands = useCallback((commands: Array<{ action: string; count: number; color?: string | null; destination?: EggDestination; nesting_box?: string; carton?: string }>) => {
    let totalCollected = 0;
    let confirmedSave = false;
    let cancelled = false;
    let micOn = false;
    let micOff = false;
    let micRefresh = false;
    
    for (const cmd of commands) {
      switch (cmd.action) {
        case 'collect':
          // Handle nesting box if provided with collect
          if (cmd.nesting_box) {
            selectBoxByName(cmd.nesting_box);
          }
          if (cmd.color) {
            for (let i = 0; i < cmd.count; i++) {
              stageEggRef.current?.(cmd.color);
              totalCollected++;
            }
          }
          break;
          
        case 'set_box':
          if (cmd.nesting_box) {
            selectBoxByName(cmd.nesting_box);
          }
          break;
          
        case 'set_carton':
          if (cmd.carton) {
            // Find matching cartons, prefer 'open' status when duplicates exist
            const matches = cartons.filter(c => 
              c.carton_number.toLowerCase().includes(cmd.carton!.toLowerCase()) ||
              cmd.carton!.toLowerCase().includes(c.carton_number.toLowerCase())
            );
            const matchedCarton = matches.find(c => (c as any).status === 'open') || matches[0];
            if (matchedCarton) {
              setActiveCarton(matchedCarton);
              toast({ title: `📦 Selected ${matchedCarton.carton_number}` });
            }
          }
          break;
          
        case 'confirm':
          confirmedSave = true;
          break;
          
        case 'cancel':
          cancelled = true;
          break;
          
        case 'mic_on':
          micOn = true;
          break;
          
        case 'mic_off':
          micOff = true;
          break;
          
        case 'mic_refresh':
          micRefresh = true;
          break;
      }
    }
    
    return { totalCollected, confirmedSave, cancelled, micOn, micOff, micRefresh };
  }, [selectBoxByName, cartons, toast]);

  // Voice input handler with debounce - accumulates transcripts before processing
  const handleVoiceTranscript = useCallback(async (text: string) => {
    // Add to buffer
    transcriptBufferRef.current.push(text);
    
    // Clear existing timeout
    if (processTimeoutRef.current) {
      clearTimeout(processTimeoutRef.current);
    }
    
    // Process after 1.5 seconds of silence
    processTimeoutRef.current = setTimeout(async () => {
      const fullTranscript = transcriptBufferRef.current.join(' ');
      transcriptBufferRef.current = [];
      
      // Use AI parsing if Smart Mode is enabled and user can use it
      if (parseMode === 'ai' && canUseAI) {
        // Consume a Smart Mode command
        const allowed = await consumeCommand();
        if (!allowed) {
          toast({ 
            variant: 'destructive', 
            title: 'Monthly limit reached', 
            description: `You've used all ${monthlyLimit} Smart Mode commands this month. Switch to Quick Mode or upgrade for unlimited.` 
          });
          setParseMode('local');
          return;
        }
        
        // Use AI parser with full context (colors + nesting boxes)
        const parseStartTime = Date.now();
        const aiCommands = await parseWithAI(fullTranscript, quickColors, boxNames);
        const parseDurationMs = Date.now() - parseStartTime;
        if (aiCommands.length > 0) {
          // Log to voice training pipeline
          const cartonNames = cartons.map(c => c.carton_number);
          logParsedCommand(fullTranscript, aiCommands, 'smart', {
            availableColors: quickColors,
            availableBoxes: boxNames,
            availableCartons: cartonNames,
            confidenceScore: 0.85,
            durationMs: parseDurationMs,
          });
          
          const { totalCollected, confirmedSave, cancelled, micOn, micOff, micRefresh } = processAICommands(aiCommands);
          
          // Handle mic control via voice
          if (micOn) {
            // Already listening if we received this command, but acknowledge
            toast({ title: '🎤 Microphone is on' });
          }
          
          if (micOff) {
            stopListeningRef.current?.();
            playAudioRef.current('mic_off');
            toast({ title: '🎤 Microphone off' });
          }
          
          // Handle mic refresh
          if (micRefresh) {
            toast({ title: '🔄 Refreshing microphone...' });
            refreshMicRef.current?.();
            playAudioRef.current('mic_on');
          }
          
          // Handle confirm action with TTS readback
          if (confirmedSave && stagedEggsRef.current.length > 0) {
            console.log('[EggCollection][AI] Confirm detected. Pending:', pendingConfirmationRef.current, 'Staged:', stagedEggsRef.current.length);
            if (pendingConfirmationRef.current) {
              // Already pending = user said "yes"/"save" again -> immediate save
              stopSpeakingRef.current();
              setPendingConfirmation(false);
              toast({ title: '💾 Saving eggs...', description: `Confirming ${stagedEggsRef.current.length} eggs` });
              setTimeout(() => { confirmAndSaveEggsRef.current?.(); }, 100);
            } else {
              // First confirm -> trigger TTS readback
              console.log('[EggCollection][AI] Triggering readback confirmation...');
              triggerReadbackConfirmationRef.current?.();
            }
          }
          
          // Handle cancel action
          if (cancelled) {
            stopSpeakingRef.current();
            setPendingConfirmation(false);
            clearStagedEggsRef.current?.();
            playAudioRef.current('error');
            toast({ title: '🗑️ Cleared staged eggs' });
          }
          
          // Auto-trigger TTS readback after staging eggs
          if (totalCollected > 0 && !confirmedSave) {
            const usageMsg = (remaining !== null) 
              ? ` (${remaining - 1} left this month)` 
              : '';
            toast({
              title: `🧠 Smart: ${totalCollected} egg${totalCollected > 1 ? 's' : ''} staged${usageMsg}`,
            });
            // Auto-trigger TTS readback so user hears summary hands-free
            setTimeout(() => { triggerReadbackConfirmationRef.current?.(); }, 300);
          }
        }
      } else {
        // Use local (quick) parser - now handles all command types!
        const parseStartTimeLocal = Date.now();
        const commands = parseTranscript(fullTranscript);
        const parseDurationMsLocal = Date.now() - parseStartTimeLocal;
        if (commands.length > 0) {
          // Log to voice training pipeline
          const cartonNames = cartons.map(c => c.carton_number);
          logParsedCommand(fullTranscript, commands, 'quick', {
            availableColors: quickColors,
            availableBoxes: boxNames,
            availableCartons: cartonNames,
            confidenceScore: 1.0,
            durationMs: parseDurationMsLocal,
          });
          
          const { totalCollected, confirmedSave, cancelled, micOn, micOff, micRefresh } = processLocalCommands(commands);
          
          // Handle mic control via voice
          if (micOn) {
            toast({ title: '🎤 Microphone is on' });
          }
          
          if (micOff) {
            stopListeningRef.current?.();
            playAudioRef.current('mic_off');
            toast({ title: '🎤 Microphone off' });
          }
          
          // Handle mic refresh
          if (micRefresh) {
            toast({ title: '🔄 Refreshing microphone...' });
            refreshMicRef.current?.();
            playAudioRef.current('mic_on');
          }
          
          // Handle confirm action with TTS readback
          if (confirmedSave && stagedEggsRef.current.length > 0) {
            console.log('[EggCollection] Confirm detected. Pending:', pendingConfirmationRef.current, 'Staged:', stagedEggsRef.current.length);
            if (pendingConfirmationRef.current) {
              // Already pending = user confirmed after readback -> immediate save
              stopSpeakingRef.current();
              setPendingConfirmation(false);
              toast({ title: '💾 Saving eggs...', description: `Confirming ${stagedEggsRef.current.length} eggs` });
              setTimeout(() => { confirmAndSaveEggsRef.current?.(); }, 100);
            } else {
              // First confirm -> trigger TTS readback
              console.log('[EggCollection] Triggering readback confirmation...');
              triggerReadbackConfirmationRef.current?.();
            }
          }
          
          // Handle cancel action
          if (cancelled) {
            stopSpeakingRef.current();
            setPendingConfirmation(false);
            clearStagedEggsRef.current?.();
            playAudioRef.current('error');
            toast({ title: '🗑️ Cleared staged eggs' });
          }
          
          // Auto-trigger TTS readback after staging eggs
          if (totalCollected > 0 && !confirmedSave) {
            toast({
              title: `Voice: ${totalCollected} egg${totalCollected > 1 ? 's' : ''} staged`,
            });
            // Auto-trigger TTS readback so user hears summary hands-free
            setTimeout(() => { triggerReadbackConfirmationRef.current?.(); }, 300);
          }
        }
      }
    }, 1500);
  }, [parseTranscript, parseWithAI, parseMode, canUseAI, isFoundingMember, isAlphaFoundingMember, consumeCommand, remaining, monthlyLimit, quickColors, boxNames, processAICommands, processLocalCommands, toast]);

  const {
    isListening,
    isConnecting,
    startListening,
    stopListening,
    refreshMic,
    partialTranscript,
  } = useElevenLabsVoice({
    onTranscript: handleVoiceTranscript,
    onError: (error) => {
      playAudioRef.current('error');
      toast({ variant: 'destructive', title: 'Voice Error', description: error });
    },
  });
  
  // Ref for mic refresh from voice commands
  const refreshMicRef = useRef<(() => Promise<void>) | null>(null);
  
  useEffect(() => {
    refreshMicRef.current = refreshMic;
  }, [refreshMic]);

  // Keep refs updated for voice command handler access
  useEffect(() => {
    playAudioRef.current = playAudio;
  }, [playAudio]);
  
  useEffect(() => {
    startListeningRef.current = startListening;
    stopListeningRef.current = stopListening;
  }, [startListening, stopListening]);

  // Refs to allow functions to be called from voice handler (defined before the functions)
  const stageEggRef = useRef<((color: string, voiceDestination?: EggDestination) => void) | null>(null);
  const confirmAndSaveEggsRef = useRef<(() => Promise<void>) | null>(null);
  const clearStagedEggsRef = useRef<(() => void) | null>(null);
  const triggerReadbackConfirmationRef = useRef<(() => Promise<void>) | null>(null);

  // Keep triggerReadbackConfirmation ref updated
  useEffect(() => {
    triggerReadbackConfirmationRef.current = triggerReadbackConfirmation;
  }, [triggerReadbackConfirmation]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (processTimeoutRef.current) {
        clearTimeout(processTimeoutRef.current);
      }
    };
  }, []);
  
  // Auto-start mic in Smart Mode for hands-free experience
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (parseMode === 'ai' && canUseAI && hasCreditsForAI && !autoStartedRef.current && !isListening && !isConnecting) {
      autoStartedRef.current = true;
      // Small delay to let component fully mount and get user gesture context
      const timer = setTimeout(async () => {
        try {
          await startListening();
          playAudio('mic_on');
        } catch (err) {
          console.warn('[EggCollection] Auto-start mic failed:', err);
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [parseMode, canUseAI, hasCreditsForAI, isListening, isConnecting, startListening, playAudio]);

  // Fetch nesting boxes, cartons, today's eggs, and layer birds
  const fetchData = useCallback(async () => {
    if (!currentFarm) return;

    const today = new Date().toISOString().split('T')[0];

    const [boxRes, cartonRes, eggsRes, birdsRes] = await Promise.all([
      supabase
        .from('nesting_boxes')
        .select('*, housing(name)')
        .eq('farm_id', currentFarm.id)
        .eq('is_active', true),
      supabase
        .from('cartons')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .in('status', ['open', 'full'])
        .order('carton_number'),
      supabase
        .from('eggs')
        .select('*')
        .eq('farm_id', currentFarm.id)
        .eq('laid_date', today),
      supabase
        .from('farm_birds')
        .select('id, display_name, leg_band_id, farm_breed:farm_breeds(local_name, egg_shell_color, global_breed:global_breeds(common_name, egg_shell_color))')
        .eq('farm_id', currentFarm.id)
        .eq('is_layer', true)
        .eq('current_status', 'active'),
    ]);

    setNestingBoxes(boxRes.data || []);
    // Cast cartons to our interface type
    const cartonsData = (cartonRes.data || []).map(c => ({
      ...c,
      destination: (c.destination || 'sale') as 'sale' | 'incubation' | 'farm_consumption'
    }));
    setCartons(cartonsData);
    setEggs(eggsRes.data || []);
    setLayerBirds((birdsRes.data as any) || []);

    // Auto-select first open carton (skip full ones)
    if (cartonsData.length > 0 && !activeCarton) {
      const firstOpen = cartonsData.find(c => c.status === 'open');
      if (firstOpen) setActiveCarton(firstOpen);
    }
  }, [currentFarm, activeCarton]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Pre-select nesting box if nestingBoxId is provided (from nesting box page or daily duty)
  useEffect(() => {
    if (nestingBoxId && nestingBoxes.length > 0 && !selectedBox) {
      const box = nestingBoxes.find(b => b.id === nestingBoxId);
      if (box) setSelectedBox(box);
    }
  }, [nestingBoxId, nestingBoxes, selectedBox]);

  // Fetch housing name for QR labels
  useEffect(() => {
    const fetchHousingName = async () => {
      const hId = housingId || duty.related_housing_id;
      if (hId) {
        const { data } = await supabase
          .from('housing')
          .select('name')
          .eq('id', hId)
          .single();
        if (data) setHousingName(data.name);
      }
    };
    fetchHousingName();
  }, [housingId, duty.related_housing_id]);

  // Auto-start duty if pending
  useEffect(() => {
    const startDuty = async () => {
      if (duty.status === 'pending') {
        await supabase
          .from('duty_instances')
          .update({
            status: 'in_progress',
            started_at: new Date().toISOString(),
          })
          .eq('id', duty.id);
      }
    };
    startDuty();
  }, [duty.id, duty.status]);

  // Create a new carton - uses shared hook, inherits destination from current active carton
  const createCarton = async () => {
    if (!currentFarm) return;
    const destination = activeCarton?.destination || 'sale';
    const newCarton = await createCartonFromHook({ destination });
    if (newCarton) {
      setActiveCarton(newCarton);
    }
  };

  // Remove egg from carton - uses shared hook
  const removeEgg = async (eggId: string) => {
    // Look in both today's eggs and all carton eggs (which includes older eggs)
    const allCartonEggs = activeCarton ? getCartonEggs(activeCarton.id) : [];
    const egg = eggs.find(e => e.id === eggId) || allCartonEggs.find(e => e.id === eggId);
    if (!egg) return;

    const eggAge = Date.now() - new Date(egg.collected_at).getTime();
    if (eggAge > 30000) {
      const confirmed = window.confirm('Remove this egg? It was collected over 30 seconds ago.');
      if (!confirmed) return;
    }

    const success = await removeEggShared(eggId);
    if (success) {
      setEggs(prev => prev.filter(e => e.id !== eggId));
      setSessionEggs(prev => prev.filter(e => e.id !== eggId));
      refetchCartonEggs();
      toast({ title: 'Egg removed', description: 'Tap a color to re-collect' });
    }
  };

  // Get egg color from selected bird's breed
  const getBirdEggColor = (bird: LayerBird): string | null => {
    const farmBreed = bird.farm_breed;
    if (farmBreed?.egg_shell_color) return farmBreed.egg_shell_color;
    if (farmBreed?.global_breed?.egg_shell_color) return farmBreed.global_breed.egg_shell_color;
    return null;
  };

  // STAGE egg locally (NOT saved to DB yet) - destination comes from active carton
  const stageEgg = (color: string) => {
    if (!activeCarton) {
      toast({ variant: 'destructive', title: 'No carton selected', description: 'Create or select a carton first' });
      return;
    }

    // Streak logic - if staged within 5 seconds, increase streak
    const now = Date.now();
    if (lastCollectTime && now - lastCollectTime < 5000) {
      setStreak(s => Math.min(s + 1, 10));
    } else {
      setStreak(1);
    }
    setLastCollectTime(now);

    // Trigger animation
    setAnimatingEgg(color);
    setTimeout(() => setAnimatingEgg(null), 500);

    // === GUESSED SOURCE LOGIC ===
    let finalBirdId: string | null = selectedBird?.id || null;
    let guessedFarmBreedId: string | null = null;
    let guessedBirdId: string | null = null;

    if (!selectedBird && dynamicColors.length > 0) {
      const guessed = getGuessedSource(colorBreedMap, color);
      guessedFarmBreedId = guessed.guessedFarmBreedId;
      guessedBirdId = guessed.guessedBirdId;
      
      if (guessedBirdId) {
        finalBirdId = guessedBirdId;
      }
    }

    // Create staged egg (NOT saved to DB) - includes nesting box name for display
    const stagedEgg: StagedEgg = {
      id: crypto.randomUUID(),
      shell_color: color,
      egg_size: eggSize,
      weight_g: weightG ? parseFloat(weightG) : null,
      nesting_box_id: selectedBox?.id || null,
      nesting_box_name: selectedBox?.name_or_number || null,
      bird_id: finalBirdId,
      guessed_farm_breed_id: guessedFarmBreedId,
      guessed_bird_id: guessedBirdId,
    };

    setStagedEggs(prev => [...prev, stagedEgg]);
  };

  // Assign ref for voice handler
  stageEggRef.current = stageEgg;

  // Remove a staged egg (before confirmation)
  const removeStagedEgg = (stagedId: string) => {
    setStagedEggs(prev => prev.filter(e => e.id !== stagedId));
  };

  // Clear all staged eggs
  const clearStagedEggs = () => {
    logCancellation();
    setStagedEggs([]);
  };

  // Assign refs for voice handler access
  clearStagedEggsRef.current = clearStagedEggs;

  // CONFIRM AND SAVE staged eggs to database (or offline storage if no connection)
  const confirmAndSaveEggs = async () => {
    if (!currentFarm || !user || !activeCarton || stagedEggs.length === 0) return;

    setIsSaving(true);
    
    // Log confirmation to voice training pipeline
    const finalEggCommands = stagedEggs.map(e => ({ color: e.shell_color, count: 1 }));
    logConfirmation(finalEggCommands);
    
    const today = new Date().toISOString().split('T')[0];
    
    // Query ALL used slot numbers for this carton to find gaps
    const { data: slotData } = await supabase
      .from('eggs')
      .select('carton_slot_number')
      .eq('carton_id', activeCarton.id)
      .not('carton_slot_number', 'is', null);
    
    const usedSlots = new Set((slotData || []).map(s => s.carton_slot_number));
    const capacity = activeCarton.capacity_eggs || 12;
    
    // Find available slots within capacity (gap-finding)
    const availableSlots: number[] = [];
    for (let i = 1; i <= capacity; i++) {
      if (!usedSlots.has(i)) availableSlots.push(i);
    }
    
    if (availableSlots.length < stagedEggs.length) {
      toast({ title: 'Carton is full', description: `Only ${availableSlots.length} slots available`, variant: 'destructive' });
      setIsSaving(false);
      return;
    }

    // Get destination from active carton (single source of truth)
    const cartonDestination = activeCarton.destination || 'sale';

    // Prepare all eggs for insert (same structure for online/offline)
    const eggsToInsert = stagedEggs.map((staged, idx) => ({
      farm_id: currentFarm.id,
      nesting_box_id: staged.nesting_box_id,
      carton_id: activeCarton.id,
      shell_color: staged.shell_color,
      egg_size: staged.egg_size,
      weight_g: staged.weight_g,
      laid_date: today,
      status: cartonDestination === 'farm_consumption' ? 'farm_consumption' : 'in_carton',
      bird_id: staged.bird_id,
      is_for_incubation: cartonDestination === 'incubation',
      guessed_farm_breed_id: staged.guessed_farm_breed_id,
      guessed_bird_id: staged.guessed_bird_id,
      carton_slot_number: availableSlots[idx],
      collection_log_id: null, // Will be set when syncing online
    }));

    try {
      // OFFLINE MODE: Store locally and sync later
      if (!isOnline) {
        await storeOfflineEggs(eggsToInsert);
        
        // Create local "fake" eggs for UI display (without actual IDs)
        const fakeEggs: CollectedEgg[] = eggsToInsert.map((egg, idx) => ({
          id: `local-${Date.now()}-${idx}`,
          shell_color: egg.shell_color,
          carton_id: egg.carton_id,
          nesting_box_id: egg.nesting_box_id,
          bird_id: egg.bird_id,
          collected_at: new Date().toISOString(),
          guessed_farm_breed_id: egg.guessed_farm_breed_id,
          guessed_bird_id: egg.guessed_bird_id,
          carton_slot_number: egg.carton_slot_number,
        }));
        
        setEggs(prev => [...prev, ...fakeEggs]);
        setSessionEggs(prev => [...prev, ...fakeEggs]);
        setStagedEggs([]);
        
        playAudio('save_success');
        toast({
          title: `📴 ${stagedEggs.length} eggs saved offline`,
          description: 'Will sync to cloud when back online',
        });
        
        setIsSaving(false);
        return;
      }

      // ONLINE MODE: Normal Supabase insert
      // Create collection log for this batch
      const { data: collectionLog } = await supabase
        .from('egg_collection_logs')
        .insert({
          farm_id: currentFarm.id,
          collected_by_user_id: user.id,
          total_eggs_collected: stagedEggs.length,
          related_housing_id: selectedBox?.housing_id || null,
          related_nesting_box_id: selectedBox?.id || null,
          related_duty_instance_id: duty.id,
        })
        .select()
        .single();

      // Update eggs with collection log ID
      const eggsWithLog = eggsToInsert.map(egg => ({
        ...egg,
        collection_log_id: collectionLog?.id || null,
      }));

      const { data: newEggs, error } = await supabase
        .from('eggs')
        .insert(eggsWithLog)
        .select();

      if (error) {
        playAudio('error');
        toast({ variant: 'destructive', title: 'Error saving eggs', description: error.message });
        return;
      }

      // Update local state
      setEggs(prev => [...prev, ...newEggs]);
      setSessionEggs(prev => [...prev, ...newEggs]);
      setStagedEggs([]); // Clear staging area
      setPendingConfirmation(false);
      
      // Refetch carton eggs so slot grid shows all eggs (not just today's)
      refetchCartonEggs();

      // Play success audio feedback
      playAudio('save_success');
      
      toast({
        title: `${newEggs.length} eggs added!`,
        description: `Added to ${activeCarton.carton_number}`,
      });

      // Check if carton is full after this insert
      const newCartonCount = usedSlots.size + newEggs.length;
      if (newCartonCount >= (activeCarton.capacity_eggs || 12)) {
        await supabase
          .from('cartons')
          .update({ status: 'full' })
          .eq('id', activeCarton.id);

        await createCarton();
        toast({ title: 'Carton full!', description: 'Started new carton' });
      }
    } catch (err) {
      console.error('Error saving eggs:', err);
      
      // If online save fails, try to save offline as fallback
      try {
        await storeOfflineEggs(eggsToInsert);
        playAudio('save_success');
        toast({
          title: '📴 Saved offline (network error)',
          description: 'Will sync when connection is stable',
        });
        setStagedEggs([]);
      } catch (offlineErr) {
        playAudio('error');
        toast({ variant: 'destructive', title: 'Error', description: 'Failed to save eggs' });
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Assign ref for voice handler access
  confirmAndSaveEggsRef.current = confirmAndSaveEggs;
  
  // Mic control handlers with audio feedback
  const handleStartListening = useCallback(async () => {
    try {
      await startListening();
      playAudio('mic_on');
    } catch (err) {
      console.error('[EggCollection] Start listening failed:', err);
    }
  }, [startListening, playAudio]);
  
  const handleStopListening = useCallback(() => {
    stopListening();
    playAudio('mic_off');
  }, [stopListening, playAudio]);

  // No longer needed - destination is determined by the active carton

  // Complete the duty
  const handleComplete = async () => {
    if (!user) return;

    // Warn if there are unsaved staged eggs
    if (stagedEggs.length > 0) {
      const confirmed = window.confirm(`You have ${stagedEggs.length} staged egg(s) not yet saved. Complete anyway? (They will be discarded)`);
      if (!confirmed) return;
    }

    const bonusPoints = Math.min(Math.floor(sessionEggs.length / 5), 5);
    const totalPoints = points + bonusPoints;

    const { error } = await supabase
      .from('duty_instances')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_by_user_id: user.id,
        notes: notes || null,
      })
      .eq('id', duty.id);

    if (error) {
      toast({ variant: 'destructive', title: 'Error completing duty', description: error.message });
      return;
    }

    // Log completion
    await supabase.from('duty_completion_logs').insert({
      farm_id: currentFarm!.id,
      instance_id: duty.id,
      user_id: user.id,
      action: 'completed',
      points_earned: totalPoints,
      notes: `Collected ${sessionEggs.length} eggs`,
    });

    // Celebration!
    setShowPointsAnimation(true);
    confetti({
      particleCount: 100 + sessionEggs.length * 10,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#4a7c59', '#d4a574', '#f4d03f'],
    });

    setTimeout(() => {
      toast({
        title: `Egg Collection Complete!`,
        description: `You collected ${sessionEggs.length} eggs!`,
      });
      navigate('/duties');
    }, 1500);
  };

  // Get eggs in active carton - use shared hook (shows ALL eggs, not just today's)
  const cartonEggs = activeCarton ? getCartonEggs(activeCarton.id) : [];
  const cartonSlots = activeCarton ? Array(activeCarton.capacity_eggs).fill(null) : [];

  // Get today's total (local eggs state is today-only, which is correct for this counter)
  const todayTotal = eggs.length;

  // Get bird display name
  const getBirdDisplayName = (bird: LayerBird) => {
    if (bird.display_name) return bird.display_name;
    if (bird.leg_band_id) return bird.leg_band_id;
    const breedName = bird.farm_breed?.local_name || bird.farm_breed?.global_breed?.common_name;
    return breedName || 'Unknown Bird';
  };

  // Get color counts for staged eggs
  const getStagedColorStats = () => {
    const stats: Record<string, number> = {};
    stagedEggs.forEach(egg => {
      stats[egg.shell_color] = (stats[egg.shell_color] || 0) + 1;
    });
    return Object.entries(stats).map(([color, count]) => ({ color, count }));
  };

  return (
    <AppLayout>
      <div className="min-h-screen-safe space-y-4 animate-fade-in max-w-2xl mx-auto pb-32">

        {/* Back button */}
        <Button variant="ghost" asChild className="mb-2">
          <Link to="/duties">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Link>
        </Button>

        {/* Offline indicator - shows when offline or has pending syncs */}
        <OfflineIndicator 
          isOnline={isOnline}
          pendingCount={pendingCount}
          isSyncing={isSyncing}
          onSync={syncPendingEggs}
        />

        {/* Header */}
        <Card className="shadow-warm bg-gradient-to-br from-farm-cream to-background">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-heading font-bold flex items-center gap-2">
                  <Egg className="h-6 w-6 text-farm-gold" />
                  {name}
                </h1>
                <p className="text-muted-foreground mt-1">
                  Tap a color to stage • {todayTotal} eggs today
                </p>
              </div>
            </div>

            {/* Session stats + Voice Controls (Mode Toggle + Mic) */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2 bg-primary/10 rounded-full px-3 py-1">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="font-medium text-sm">{sessionEggs.length} saved</span>
                </div>
                {streak > 1 && (
                  <div className="flex items-center gap-1 bg-farm-gold/20 text-farm-gold rounded-full px-3 py-1 animate-pulse">
                    <span className="font-bold">{streak}x</span>
                    <span>streak!</span>
                  </div>
                )}
              </div>
              
              {/* Voice Controls - Mode Toggle + Mic Button together */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Voice Mode Toggle */}
                <ToggleGroup 
                  type="single" 
                  value={parseMode} 
                  onValueChange={(val) => val && setParseMode(val as 'local' | 'ai')}
                  className="bg-muted rounded-lg p-0.5"
                >
                  <ToggleGroupItem 
                    value="local" 
                    className="text-xs px-2 py-1 h-8 data-[state=on]:bg-background"
                  >
                    <Zap className="h-3 w-3 mr-1" />
                    Quick
                  </ToggleGroupItem>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span>
                          <ToggleGroupItem 
                            value="ai" 
                            disabled={!canUseAI || !hasCreditsForAI}
                            className={cn(
                              "text-xs px-2 py-1 h-8 data-[state=on]:bg-amber-500 data-[state=on]:text-white",
                              !hasCreditsForAI && "opacity-50"
                            )}
                          >
                            <Sparkles className="h-3 w-3 mr-1" />
                            Smart
                            {remaining !== null && (
                              <Badge variant="outline" className="ml-1 text-[10px] px-1 py-0 border-current">
                                {remaining}
                              </Badge>
                            )}
                          </ToggleGroupItem>
                        </span>
                      </TooltipTrigger>
                      {!hasCreditsForAI && (
                        <TooltipContent>
                          <p className="text-xs">Monthly Smart Mode limit reached. Tap "Upgrade" below for unlimited.</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </TooltipProvider>
                </ToggleGroup>
                
                {/* Mic Button - disabled when offline since ElevenLabs requires internet */}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button
                          variant={isListening ? "destructive" : "default"}
                          size="sm"
                          className={cn(
                            "gap-2 transition-all min-w-[80px]",
                            isListening && "animate-pulse",
                            !isOnline && "opacity-50"
                          )}
                          onClick={isListening ? handleStopListening : handleStartListening}
                          disabled={isConnecting || !isOnline}
                        >
                          {isConnecting ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : isListening ? (
                            <MicOff className="h-4 w-4" />
                          ) : (
                            <Mic className="h-4 w-4" />
                          )}
                          {isConnecting ? '...' : isListening ? 'Stop' : 'Voice'}
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!isOnline && (
                      <TooltipContent>
                        <p className="text-xs">Voice requires internet connection. Use tap collection while offline.</p>
                      </TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>
              </div>

              {/* HD Voice toggle - currently disabled while we optimize costs */}
            </div>
            
            {/* Voice hint - moved here near voice controls */}
            {!isListening && (
              <p className="text-xs text-center text-muted-foreground mt-2">
                {parseMode === 'ai' 
                  ? '🧠 Say "got three browns and a blue one, put the blue in the incubator"'
                  : '⚡ Say "three brown, two white for home" to stage eggs'}
              </p>
            )}
            {isAIParsing && (
              <div className="flex items-center justify-center gap-2 mt-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>AI is thinking...</span>
              </div>
            )}

            {/* Smart Mode usage indicator */}
            {parseMode === 'ai' && remaining !== null && (
              <div className="mt-2 flex items-center justify-end gap-2">
                <Badge variant="outline" className="text-xs">
                  {remaining}/{monthlyLimit} left this month
                </Badge>
                {!hasRemainingCommands && (
                  <span className="text-xs text-destructive">Limit reached</span>
                )}
              </div>
            )}

            {/* Smart Mode Upgrade Banner */}
            {!hasSmartModeSubscription && !isFoundingMember && !isAlphaFoundingMember && (
              <div className="mt-3 p-3 rounded-lg border border-dashed border-muted-foreground/30 bg-muted/50 flex items-center gap-3">
                <Sparkles className="h-5 w-5 text-accent flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {hasRemainingCommands
                      ? `${remaining} Smart Mode commands left`
                      : 'Smart Mode limit reached'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Upgrade for unlimited AI voice commands — $3/mo
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-shrink-0"
                  disabled={actionLoading}
                  onClick={async () => {
                    try { await startCheckout(); } catch {}
                  }}
                >
                  {actionLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />}
                  Upgrade
                </Button>
              </div>
            )}

            {/* Manage Subscription link for paying users */}
            {hasSmartModeSubscription && (
              <div className="mt-2 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground"
                  disabled={actionLoading}
                  onClick={async () => {
                    try { await openCustomerPortal(); } catch {}
                  }}
                >
                  Manage subscription
                </Button>
              </div>
            )}
            
            {/* Partial transcript display - visible at top when speaking */}
            {partialTranscript && (
              <div className="mt-3 p-2 bg-primary/10 rounded-md text-sm animate-pulse">
                🎤 {partialTranscript}...
              </div>
            )}
          </CardContent>
        </Card>

        {/* STAGED EGGS PREVIEW - Confirmation before saving */}
        {stagedEggs.length > 0 && (
          <Card className="shadow-warm border-2 border-amber-400 bg-amber-50 dark:bg-amber-900/20">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  📋 Ready to Add ({stagedEggs.length})
                </span>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={clearStagedEggs}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Clear
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Color summary */}
              <div className="flex flex-wrap gap-2">
                {getStagedColorStats().map(({ color, count }) => (
                  <Badge 
                    key={color}
                    variant="secondary"
                    className="flex items-center gap-1"
                  >
                    <EggIcon color={color} size="sm" />
                    <span>{count} {color}</span>
                  </Badge>
                ))}
              </div>
              
              {/* Individual eggs - tap to remove */}
              {/* Context showing target carton and nesting box */}
              <div className="flex items-center gap-2 text-sm bg-muted/50 rounded-md px-3 py-2">
                <Package className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{activeCarton?.carton_number}</span>
                {activeCarton?.destination && (
                  <Badge variant="outline" className="text-xs">
                    {activeCarton.destination === 'sale' && '💰 Sale'}
                    {activeCarton.destination === 'incubation' && '🔥 Hatch'}
                    {activeCarton.destination === 'farm_consumption' && '🏠 Home'}
                  </Badge>
                )}
                {selectedBox && (
                  <>
                    <span className="text-muted-foreground">•</span>
                    <span className="text-muted-foreground">Box: {selectedBox.name_or_number}</span>
                  </>
                )}
              </div>

              {/* Individual eggs - tap to remove, shows nesting box if set */}
              <div className="flex flex-wrap gap-2">
                {stagedEggs.map((egg) => (
                  <button
                    key={egg.id}
                    onClick={() => removeStagedEgg(egg.id)}
                    className="flex items-center gap-1 px-2 py-1 bg-background rounded-full text-xs border hover:bg-destructive/10 hover:border-destructive/30 transition-colors group"
                    title="Tap to remove"
                  >
                    <EggIcon color={egg.shell_color} size="sm" />
                    <span>{egg.shell_color}</span>
                    {egg.nesting_box_name && (
                      <span className="text-muted-foreground">({egg.nesting_box_name})</span>
                    )}
                    <X className="h-3 w-3 text-muted-foreground group-hover:text-destructive" />
                  </button>
                ))}
              </div>

              {/* Confirm button - direct save (manual fallback); voice flow handles readback automatically */}
              <Button 
                onClick={() => {
                  if (pendingConfirmation) {
                    stopSpeaking();
                    setPendingConfirmation(false);
                  }
                  confirmAndSaveEggs();
                }}
                disabled={isSaving}
                className="w-full bg-amber-500 hover:bg-amber-600 text-white"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                )}
                {`Confirm & Add to ${activeCarton?.carton_number}`}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Active Carton Display */}
        <Card className={cn(
          "shadow-warm transition-colors",
          activeCarton?.destination === 'incubation' && "bg-amber-50/50 dark:bg-amber-900/10 border-amber-200",
          activeCarton?.destination === 'farm_consumption' && "bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200"
        )}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <Package className="h-5 w-5" />
                {activeCarton?.carton_number || 'No Carton'}
                {activeCarton?.destination && (
                  <Badge 
                    variant="secondary" 
                    className={cn(
                      "text-xs",
                      activeCarton.destination === 'sale' && "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
                      activeCarton.destination === 'incubation' && "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
                      activeCarton.destination === 'farm_consumption' && "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                    )}
                  >
                    {activeCarton.destination === 'sale' && <><ShoppingCart className="h-3 w-3 mr-1" />Sale</>}
                    {activeCarton.destination === 'incubation' && <><FlameKindling className="h-3 w-3 mr-1" />Hatch</>}
                    {activeCarton.destination === 'farm_consumption' && <><Home className="h-3 w-3 mr-1" />Home</>}
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  {cartonEggs.length}/{activeCarton?.capacity_eggs || 12}
                </span>
                <Button variant="outline" size="sm" onClick={createCarton}>
                  <Plus className="h-4 w-4 mr-1" />
                  New
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Visual carton grid - TAP TO REMOVE */}
            <div className="grid grid-cols-6 gap-2">
              {cartonSlots.map((_, index) => {
                const egg = cartonEggs[index];
                return (
                  <div
                    key={index}
                    className={cn(
                      "aspect-square rounded-lg border-2 border-dashed flex items-center justify-center transition-all relative group",
                      egg ? "border-transparent bg-muted/30 cursor-pointer hover:bg-destructive/10" : "border-muted-foreground/20",
                      animatingEgg && index === cartonEggs.length && "animate-bounce"
                    )}
                    onClick={() => egg && removeEgg(egg.id)}
                    title={egg ? "Tap to remove" : undefined}
                  >
                    {egg && (
                      <>
                        <EggIcon color={egg.shell_color} size="lg" />
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-destructive/20 rounded-lg">
                          <X className="h-4 w-4 text-destructive" />
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground text-center mt-2">
              Tap an egg to remove it
            </p>

            {/* Carton selector with purpose icons */}
            {cartons.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
                {cartons.map(carton => {
                  const isFull = carton.status === 'full' || carton.status === 'closed';
                  return (
                    <Button
                      key={carton.id}
                      variant={activeCarton?.id === carton.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => !isFull && setActiveCarton(carton)}
                      disabled={isFull}
                      className={cn("whitespace-nowrap", isFull && "opacity-50")}
                    >
                      {carton.carton_number}
                      {isFull && <span className="ml-1 text-xs">(Full)</span>}
                      {carton.destination === 'sale' && <ShoppingCart className="h-3 w-3 ml-1 text-green-600" />}
                      {carton.destination === 'incubation' && <FlameKindling className="h-3 w-3 ml-1 text-amber-500" />}
                      {carton.destination === 'farm_consumption' && <Home className="h-3 w-3 ml-1 text-blue-500" />}
                    </Button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Nesting Box Selection - REQUIRED per Manus spec */}
        <Card className="shadow-warm">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-lg">Nesting Box</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={selectedBox === null ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedBox(null)}
              >
                Any Box
              </Button>
              {nestingBoxes.map(box => {
                const boxEggsToday = eggs.filter(e => e.nesting_box_id === box.id).length;
                return (
                  <Button
                    key={box.id}
                    variant={selectedBox?.id === box.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedBox(box)}
                    className="relative"
                  >
                    {box.name_or_number}
                    {boxEggsToday > 0 && (
                      <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs rounded-full w-4 h-4 flex items-center justify-center">
                        {boxEggsToday}
                      </span>
                    )}
                  </Button>
                );
              })}
            </div>
            {nestingBoxes.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No nesting boxes set up.{' '}
                <Link to="/nesting-boxes" className="text-primary underline">
                  Add some
                </Link>{' '}
                to track eggs by location.
              </p>
            )}
          </CardContent>
        </Card>

        {/* QR Label for Egg Collection - Single Housing-Level QR */}
        {(housingId || duty.related_housing_id) && (
          <Card className="shadow-warm border-primary/20 border-2">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <QrCode className="h-5 w-5 text-primary" />
                Scan to Collect Eggs
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Print and place this QR code inside your coop
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="default"
                className="w-full h-14"
                onClick={() => setShowHousingQR(true)}
              >
                <QrCode className="h-5 w-5 mr-2" />
                Generate QR for {housingName}
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                Scanning this QR will open or create an egg collection duty for today
              </p>
            </CardContent>
          </Card>
        )}

        {/* Quick Color Picker - DYNAMIC COLORS FROM LOCATION BREEDS */}
        <Card className="shadow-warm border-2 border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-lg">
              Tap to Stage! 🥚
            </CardTitle>
            {dynamicColors.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Colors from birds in this location
              </p>
            )}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {quickColors.map(color => (
                <Button
                  key={color}
                  variant="outline"
                  className={cn(
                    "h-16 flex flex-col items-center justify-center gap-1 transition-all hover:scale-105 active:scale-95",
                    animatingEgg === color && "animate-pulse ring-2 ring-primary"
                  )}
                  onClick={() => stageEgg(color)}
                  disabled={!activeCarton}
                >
                  <EggIcon color={color} size="lg" />
                  <span className="text-xs">{color}</span>
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-start mt-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAllColors(!showAllColors)}
              >
                {showAllColors ? 'Show Less' : 'More Colors...'}
              </Button>
            </div>
            
          </CardContent>
        </Card>

        {/* Egg Sizes (Optional) - For tracking size/weight per egg */}
        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <Card className="shadow-warm">
            <CollapsibleTrigger asChild>
              <CardHeader className="pb-2 cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="font-heading text-lg flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Egg className="h-5 w-5" />
                    Egg Sizes
                    <Badge variant="outline" className="text-xs font-normal">Optional</Badge>
                  </span>
                  <ChevronDown className={cn(
                    "h-4 w-4 transition-transform",
                    advancedOpen && "rotate-180"
                  )} />
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Track egg sizes to monitor feed schedule effectiveness. All staged eggs will use this size.
                </p>
                
                {/* Egg Size - Quick Toggle Buttons */}
                <div className="space-y-2">
                  <Label>Default Size for New Eggs</Label>
                  <div className="flex flex-wrap gap-2">
                    {['Small', 'Medium', 'Large', 'Extra Large', 'Jumbo'].map(size => (
                      <Button
                        key={size}
                        variant={eggSize === size ? "default" : "outline"}
                        size="sm"
                        onClick={() => setEggSize(size)}
                      >
                        {size}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Weight (optional) */}
                <div className="space-y-2">
                  <Label>Egg Weight (grams) - Optional</Label>
                  <Input 
                    type="number" 
                    value={weightG} 
                    onChange={(e) => setWeightG(e.target.value)}
                    placeholder="e.g., 62"
                    className="max-w-[150px]"
                  />
                  <p className="text-xs text-muted-foreground">
                    Useful for tracking feed optimization results
                  </p>
                </div>

                {/* Bird Selector */}
                {layerBirds.length > 0 && (
                  <div className="space-y-2 pt-2 border-t">
                    <Label className="flex items-center gap-2">
                      <Bird className="h-4 w-4" />
                      Override: Assign to Specific Bird
                    </Label>
                    <Select
                      value={selectedBird?.id || ''}
                      onValueChange={(value) => {
                        if (value === 'none') {
                          setSelectedBird(null);
                        } else {
                          const bird = layerBirds.find(b => b.id === value);
                          setSelectedBird(bird || null);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Auto-detect from color..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Auto-detect from color</SelectItem>
                        {layerBirds.map(bird => (
                          <SelectItem key={bird.id} value={bird.id}>
                            {getBirdDisplayName(bird)}
                            {getBirdEggColor(bird) && (
                              <span className="text-muted-foreground ml-2">
                                ({getBirdEggColor(bird)} eggs)
                              </span>
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Leave on "Auto-detect" to let the system guess the bird based on egg color
                    </p>
                  </div>
                )}
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* Notes */}
        <Card className="shadow-warm">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-sm flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Notes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Any observations? Broken eggs, oddities..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="text-sm"
            />
          </CardContent>
        </Card>

        {/* Fixed bottom complete button with safe area */}
        <div className="fixed bottom-0 inset-x-0 p-4 pb-safe bg-background/95 backdrop-blur border-t z-50">
          <div className="max-w-2xl mx-auto px-4">
            <Button 
              onClick={handleComplete} 
              className="w-full h-14 text-lg font-heading"
              size="lg"
            >
              <CheckCircle2 className="h-6 w-6 mr-2" />
              Complete • {sessionEggs.length} eggs collected
              {stagedEggs.length > 0 && (
                <span className="ml-2 text-sm opacity-80">
                  ({stagedEggs.length} staged)
                </span>
              )}
            </Button>
          </div>
        </div>
      </div>
      
      {/* QR Dialog for Egg Collection */}
      <GenerateQRDialog
        open={showHousingQR}
        onOpenChange={setShowHousingQR}
        assetType="EGG_COLLECTION"
        assetId={housingId || duty.related_housing_id || ''}
        defaultLabel={`${housingName} - Egg Collection`}
      />
    </AppLayout>
  );
}
