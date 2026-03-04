import { Injectable } from '@nestjs/common';
import TelegramBot, { Message, CallbackQuery } from 'node-telegram-bot-api';
import * as dotenv from 'dotenv';
dotenv.config();

interface UserSession {
  step: 'name' | 'phone' | 'location' | 'menu' | 'product';
  name?: string;
  phone?: string;
  location?: { latitude: number; longitude: number };
  cart?: any[];
}

@Injectable()
export class AppService {
  private bot: TelegramBot;
  private sessions: Record<number, UserSession> = {};

  constructor() {
    // .env fayldan tokenni olamiz
    this.bot = new TelegramBot(process.env.BOT_TOKEN!, { polling: true });
    this.initializeBot();
  }

  private initializeBot() {
    // /start
    this.bot.onText(/\/start/, (msg: Message) => {
      const chatId = msg.chat.id;
      this.sessions[chatId] = { step: 'name', cart: [] };
      this.bot.sendMessage(
        chatId,
        `Assalomu alaykum, hurmatli ${msg.from?.first_name || 'foydalanuvchi'}!\nIltimos, ismingizni kiriting:`
      );
    });

    // Foydalanuvchi yuborgan xabarlar
    this.bot.on('message', (msg: Message) => {
      const chatId = msg.chat.id;
      const session = this.sessions[chatId];
      if (!session) return;

      // Ism qabul qilish
      if (session.step === 'name') {
        session.name = msg.text || '';
        session.step = 'phone';
        this.bot.sendMessage(chatId, 'Telefon raqamingizni yuboring:', {
          reply_markup: {
            keyboard: [[{ text: '📞 Telefon raqam yuborish', request_contact: true }]],
            one_time_keyboard: true,
          },
        });
        return;
      }

      // Telefon raqami qabul qilish
      if (session.step === 'phone' && msg.contact) {
        session.phone = msg.contact.phone_number;
        session.step = 'location';
        this.bot.sendMessage(chatId, 'Joylashuvingizni yuboring:', {
          reply_markup: {
            keyboard: [[{ text: '📍 Joylashuvni yuborish', request_location: true }]],
            one_time_keyboard: true,
          },
        });
        return;
      }

      // Joylashuv qabul qilish
      if (session.step === 'location' && msg.location) {
        session.location = { latitude: msg.location.latitude, longitude: msg.location.longitude };
        session.step = 'menu';
        this.sendMenu(chatId);
        return;
      }
    });

    // Inline tugmalar (menyu va buyurtma)
    this.bot.on('callback_query', (query: CallbackQuery) => {
      const chatId = query.message?.chat.id;
      if (!chatId) return;
      const data = query.data;
      const session = this.sessions[chatId];
      if (!session) return;

      // Mahsulotlar bo‘limi
      if (data === 'drinks' || data === 'foods' || data === 'desserts') {
        this.sendProducts(chatId, data);
      }

      // Buyurtma berish
      if (data?.startsWith('order_')) {
        const productId = data.split('_')[1];
        const product = this.getProductById(productId);
        if (!product) return;
        session.cart?.push(product);
        this.bot.answerCallbackQuery(query.id, {
          text: `${product.name} savatingizga qo'shildi ✅`,
        });
      }
    });
  }

  private sendMenu(chatId: number) {
    this.bot.sendMessage(chatId, 'Iltimos, bo‘limni tanlang:', {
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Ichimliklar', callback_data: 'drinks' }],
          [{ text: 'Yeguliklar', callback_data: 'foods' }],
          [{ text: 'Shirinliklar', callback_data: 'desserts' }],
        ],
        resize_keyboard:true
      },
    });
  }

  private sendProducts(chatId: number, category: string) {
    const products = this.getProductsByCategory(category);
    products.forEach((p) => {
      this.bot.sendPhoto(chatId, p.photo, {
        caption: `📌 ${p.name}\n💰 Narxi: ${p.price} so'm\n📋 Tarkibi: ${p.ingredients}`,
        reply_markup: {
          inline_keyboard: [[{ text: 'Buyurtma berish', callback_data: `order_${p.id}` }]],
        },
      });
    });
  }

  private getProductsByCategory(category: string) {
    const allProducts = [
      {
        id: 1,
        name: 'Cola',
        category: 'drinks',
        price: 5000,
        ingredients: 'Soda',
        photo: 'https://i.imgur.com/NH0Q0Jl.jpg',
      },
      {
        id: 2,
        name: 'Burger',
        category: 'foods',
        price: 25000,
        ingredients: 'Go‘sht, non, sos',
        photo: 'https://i.imgur.com/ikpP6ru.jpg',
      },
      {
        id: 3,
        name: 'Cake',
        category: 'desserts',
        price: 12000,
        ingredients: 'Un, shakar, tuxum',
        photo: 'https://i.imgur.com/Z7A3Bda.jpg',
      },
    ];
    return allProducts.filter((p) => p.category === category);
  }

  private getProductById(id: string | number) {
    const allProducts = [
      {
        id: 1,
        name: 'Cola',
        category: 'drinks',
        price: 5000,
        ingredients: 'Soda',
        photo: 'https://i.imgur.com/NH0Q0Jl.jpg',
      },
      {
        id: 2,
        name: 'Burger',
        category: 'foods',
        price: 25000,
        ingredients: 'Go‘sht, non, sos',
        photo: 'https://i.imgur.com/ikpP6ru.jpg',
      },
      {
        id: 3,
        name: 'Cake',
        category: 'desserts',
        price: 12000,
        ingredients: 'Un, shakar, tuxum',
        photo: 'https://i.imgur.com/Z7A3Bda.jpg',
      },
    ];
    return allProducts.find((p) => p.id.toString() === id.toString());
  }
}