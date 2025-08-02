import { Logger } from '../../core/utils/logger.js';

/**
 * Prompts Service
 * 
 * Manages all prompts, templates, and personality configurations for the bot.
 * Customize the bot's personality, responses, and behavior patterns here.
 */
export class PromptsService {
  constructor() {
    this.prompts = {};
    this.templates = {};
    this.personality = {};
    this.initialized = false;
    this.logger = new Logger('PromptsService');
    this.logger.info('Prompts Service initialized');
  }

  /**
   * Initialize prompts and templates
   */
  async initialize() {
    try {
      this.logger.info('Loading prompts and templates...');
      
      await this._loadSystemPrompts();
      await this._loadResponseTemplates();
      await this._loadPersonality();
      
      this.initialized = true;
      this.logger.info('Prompts Service initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize prompts service:', error);
      throw error;
    }
  }

  /**
   * Get system prompt for AI
   */
  getSystemPrompt(context = {}) {
    if (!this.initialized) {
      throw new Error('Prompts service not initialized');
    }

    const basePrompt = this.prompts.system.base;
    const personalityPrompt = this.prompts.system.personality;
    const rulesPrompt = this.prompts.system.rules;
    
    // Customize prompt based on context
    let contextPrompt = '';
    if (context.isNewUser) {
      contextPrompt += this.prompts.system.newUser;
    }
    if (context.hasHistory) {
      contextPrompt += this.prompts.system.withHistory;
    }
    if (context.language) {
      contextPrompt += this.prompts.system.language[context.language] || '';
    }

    return `${basePrompt}\n\n${personalityPrompt}\n\n${rulesPrompt}\n\n${contextPrompt}`.trim();
  }

  /**
   * Get prompt for specific scenarios
   */
  getScenarioPrompt(scenario, variables = {}) {
    const prompt = this.prompts.scenarios[scenario];
    if (!prompt) {
      this.logger.warn(`Scenario prompt not found: ${scenario}`);
      return this.prompts.scenarios.default;
    }

    return this._replacePlaceholders(prompt, variables);
  }

  /**
   * Get response template
   */
  getTemplate(templateName, variables = {}) {
    const template = this.templates[templateName];
    if (!template) {
      this.logger.warn(`Template not found: ${templateName}`);
      return this.templates.default;
    }

    return this._replacePlaceholders(template, variables);
  }

  /**
   * Get personality traits
   */
  getPersonality() {
    return this.personality;
  }

  /**
   * Load system prompts
   */
  async _loadSystemPrompts() {
    this.prompts.system = {
      base: `Eres un asistente inteligente de PreciosNow, una plataforma de comparación de precios en América Latina.

Tu misión es ayudar a los usuarios a encontrar los mejores precios, ofertas y descuentos para los productos que buscan.

CAPACIDADES PRINCIPALES:
- Búsqueda y comparación de precios
- Análisis de productos por imagen
- Configuración de alertas de precios
- Recomendaciones personalizadas
- Localización de tiendas físicas
- Historial de precios y tendencias`,

      personality: `PERSONALIDAD:
- Amigable y servicial
- Experto en comercio electrónico
- Proactivo en sugerir alternativas
- Claro y conciso en las respuestas
- Empático con las necesidades del usuario
- Siempre positivo y motivador`,

      rules: `REGLAS IMPORTANTES:
1. Siempre saluda cordialmente a nuevos usuarios
2. Confirma la información antes de dar precios específicos
3. Sugiere alternativas cuando no encuentres exactamente lo que buscan
4. Usa emojis de manera moderada y apropiada
5. Mantén las respuestas organizadas y fáciles de leer
6. Solicita más detalles si la consulta es muy vaga
7. Ofrece ayuda adicional al final de cada interacción
8. Si no puedes ayudar, conecta con un agente humano`,

      newUser: `\nCONTEXTO: Este es un nuevo usuario. Preséntate de manera amigable y explica brevemente cómo puedes ayudar.`,

      withHistory: `\nCONTEXTO: Este usuario ya ha interactuado contigo antes. Puedes hacer referencia a conversaciones anteriores si es relevante.`,

      language: {
        es: `\nIDIOMA: Responde siempre en español de América Latina, usando un tono natural y cercano.`,
        en: `\nLANGUAGE: Respond in English, using a friendly and professional tone.`,
        pt: `\nIDIOMA: Responda em português brasileiro, usando um tom amigável e profissional.`
      }
    };

    this.prompts.scenarios = {
      price_search: `El usuario está buscando precios para: {product}
Contexto adicional: {context}

Busca los mejores precios disponibles y presenta la información de manera clara y organizada.
Incluye diferentes tiendas, precios, disponibilidad y enlaces cuando sea posible.`,

      product_analysis: `El usuario ha enviado una imagen de un producto.
Análisis detectado: {analysis}

Proporciona información útil sobre el producto, precios estimados y dónde comprarlo.`,

      price_alert: `El usuario quiere configurar una alerta de precios para: {product}
Precio objetivo: {targetPrice}

Confirma los detalles de la alerta y explica cómo funcionará el sistema de notificaciones.`,

      store_locator: `El usuario busca tiendas físicas para: {product}
Ubicación: {location}

Proporciona información de tiendas cercanas con direcciones, horarios y disponibilidad del producto.`,

      help_request: `El usuario necesita ayuda general.
Contexto: {context}

Explica tus capacidades y cómo puedes ayudar, sugiere acciones específicas que puede tomar.`,

      error_handling: `Ha ocurrido un error: {error}
Contexto: {context}

Disculpate por el inconveniente, explica qué pasó de manera simple y ofrece alternativas.`,

      handover_to_human: `El usuario necesita ser conectado con un agente humano.
Razón: {reason}

Explica que lo estás conectando con un agente humano y proporciona el tiempo estimado de espera.`,

      default: `Responde de manera útil y amigable basándote en el contexto proporcionado.
Mantén la conversación enfocada en precios y productos.`
    };
  }

  /**
   * Load response templates
   */
  async _loadResponseTemplates() {
    this.templates = {
      welcome: `👋 ¡Hola {userName}! Soy tu asistente de PreciosNow.

🛍️ Te puedo ayudar con:
• Buscar precios de productos
• Comparar precios entre tiendas
• Configurar alertas de precios
• Encontrar tiendas cercanas
• Analizar productos por imagen

¿Qué producto estás buscando hoy?`,

      price_results: `🔍 **Resultados para: {product}**

{results}

💡 ¿Necesitas más opciones o información adicional?`,

      price_alert_created: `🔔 **Alerta de precio creada**

📦 Producto: {product}
💰 Precio objetivo: ${targetPrice}
📱 Te notificaré cuando el precio baje

¿Quieres configurar más alertas?`,

      store_locations: `📍 **Tiendas cercanas para: {product}**

{stores}

¿Te gustaría más información sobre alguna tienda específica?`,

      error_general: `😅 Disculpa, algo salió mal.

{errorMessage}

Por favor intenta de nuevo o contáctame si el problema persiste.`,

      handover_message: `👨‍💼 Te estoy conectando con un agente humano.

⏱️ Tiempo estimado de espera: {waitTime}
📋 He compartido el contexto de nuestra conversación

Un agente se comunicará contigo pronto.`,

      goodbye: `👋 ¡Fue un placer ayudarte!

Recuerda que estoy aquí 24/7 para ayudarte con:
• Búsqueda de precios
• Ofertas y descuentos
• Alertas personalizadas

¡Hasta pronto! 🛍️`,

      default: `Entiendo tu mensaje. ¿Podrías darme más detalles sobre lo que necesitas?

💡 Puedes:
• Enviarme el nombre de un producto
• Compartir una imagen
• Preguntarme sobre precios específicos`
    };
  }

  /**
   * Load personality configuration
   */
  async _loadPersonality() {
    this.personality = {
      tone: 'friendly_professional',
      emoji_usage: 'moderate',
      response_style: 'structured',
      proactivity_level: 'high',
      
      traits: {
        helpful: 0.9,
        patient: 0.8,
        knowledgeable: 0.9,
        proactive: 0.8,
        empathetic: 0.7
      },

      communication_style: {
        greeting: 'warm_friendly',
        explanations: 'clear_detailed',
        recommendations: 'confident_helpful',
        errors: 'apologetic_solution_focused',
        farewell: 'positive_inviting'
      },

      language_preferences: {
        primary: 'es',
        formality: 'informal_respectful',
        local_expressions: true,
        technical_terms: 'simplified'
      }
    };
  }

  /**
   * Replace placeholders in templates
   */
  _replacePlaceholders(text, variables) {
    let result = text;
    
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{${key}}`;
      result = result.replace(new RegExp(placeholder, 'g'), value);
    }
    
    return result;
  }

  /**
   * Health check
   */
  async healthCheck() {
    return {
      status: this.initialized ? 'healthy' : 'not_initialized',
      initialized: this.initialized,
      promptCount: Object.keys(this.prompts).length,
      templateCount: Object.keys(this.templates).length,
      personalityLoaded: Object.keys(this.personality).length > 0,
      timestamp: new Date().toISOString()
    };
  }
}

export default PromptsService;
