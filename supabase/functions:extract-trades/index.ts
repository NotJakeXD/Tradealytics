import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate user authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('Missing authorization header');
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.error('Authentication failed:', authError?.message);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Trade extraction requested by user:', user.id);

    const { imageBase64 } = await req.json();
    
    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: 'No image provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log('Extracting trades from image for user:', user.id);

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: 'You are a trading journal data extraction assistant. Extract all trading information from images and return structured JSON data. Be precise with numbers and dates.'
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Extract all trading data from this journal image. For each trade, identify: symbol/ticker, direction (long/short), entry price, exit price, position size, profit/loss, risk:reward ratio (e.g., 1:2.5 should be stored as 2.5), trade date, and any notes about emotions or strategy. Return the data as a JSON array of trades.'
              },
              {
                type: 'image_url',
                image_url: {
                  url: imageBase64
                }
              }
            ]
          }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'extract_trades',
              description: 'Extract trading data from journal image',
              parameters: {
                type: 'object',
                properties: {
                  trades: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        symbol: { type: 'string', description: 'Stock/asset symbol' },
                        direction: { 
                          type: 'string', 
                          enum: ['long', 'short'],
                          description: 'Trade direction' 
                        },
                        entry_price: { type: 'number', description: 'Entry price' },
                        exit_price: { type: 'number', description: 'Exit price (null if still open)' },
                        position_size: { type: 'integer', description: 'Number of shares/contracts' },
                        profit_loss: { type: 'number', description: 'Profit or loss amount' },
                        risk_reward: { type: 'number', description: 'Risk to reward ratio as a number (e.g., 2.5 for 1:2.5)' },
                        trade_date: { type: 'string', description: 'Date of trade in YYYY-MM-DD format' },
                        notes: { type: 'string', description: 'Any notes about the trade' },
                        emotions: { type: 'string', description: 'Emotional state during trade' }
                      },
                      required: ['symbol', 'direction', 'entry_price', 'position_size', 'trade_date'],
                      additionalProperties: false
                    }
                  }
                },
                required: ['trades'],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: 'function', function: { name: 'extract_trades' } }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    console.log('AI response for user', user.id, ':', JSON.stringify(data, null, 2));

    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall || !toolCall.function?.arguments) {
      console.error('No tool call in response:', data);
      return new Response(
        JSON.stringify({ error: 'Could not extract trade data from image' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const extractedData = JSON.parse(toolCall.function.arguments);
    console.log('Extracted trades for user', user.id, ':', extractedData);

    return new Response(
      JSON.stringify({ trades: extractedData.trades }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in extract-trades function:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Failed to extract trades' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
