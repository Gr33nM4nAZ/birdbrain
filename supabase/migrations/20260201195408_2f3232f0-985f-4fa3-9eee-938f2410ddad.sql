-- Add AI Voice Parsing feature module for credit-based usage
INSERT INTO feature_modules (
  module_key, 
  module_name, 
  description, 
  credit_cost, 
  is_premium, 
  icon_name, 
  sort_order,
  is_active
) VALUES (
  'ai_voice_parsing', 
  'Smart Voice Commands', 
  'AI-powered natural language parsing for complex egg collection commands',
  1,
  true,
  'Mic',
  20,
  true
);