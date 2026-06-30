import AsyncStorage from '@react-native-async-storage/async-storage';

const OTP_LENGTH = 6;

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const OTP_STORAGE_KEY = 'demo_otp';
const OTP_DEST_KEY = 'demo_otp_dest';

export async function sendOTP(type: 'sms' | 'email', destination: string): Promise<{ success: boolean; message: string; otp: string }> {
  const otp = generateOTP();

  try {
    await AsyncStorage.multiSet([[OTP_STORAGE_KEY, otp], [OTP_DEST_KEY, destination]]);

    let emailSent = false;

    if (type === 'sms') {
      const { sendSMS } = await import('./sms');
      const result = await sendSMS(destination, `Your Yokesh Auto Mobiles OTP is: ${otp}. Valid for 5 minutes.`);
      emailSent = result.sent;
    }

    // Try email delivery if OTP template is configured
    const { EMAILJS_TEMPLATE_ID_OTP } = await import('../constants/config');
    if (EMAILJS_TEMPLATE_ID_OTP) {
      try {
        const { sendEmail, baseParams } = await import('./emailjs');
        const email = type === 'email' ? destination : '';
        const phone = type === 'sms' ? destination : '';
        const toEmail = type === 'email' ? destination : `${phone}@jio.com`;
        await sendEmail(EMAILJS_TEMPLATE_ID_OTP, baseParams(toEmail, destination, {
          otp_code: otp,
          customer_name: destination,
          destination: destination,
          message: `Your OTP for Yokesh Auto Mobiles login is: ${otp}. Valid for 5 minutes.`
        }));
        emailSent = true;
      } catch (e) {}
    }

    return {
      success: true,
      message: emailSent
        ? `OTP sent to your ${type === 'sms' ? 'mobile' : 'email'}`
        : 'OTP generated (delivery unavailable, see code below)',
      otp
    };
  } catch (error) {
    return {
      success: false,
      message: 'Failed to send OTP. Please try again.',
      otp: ''
    };
  }
}

export async function getLastOTP(): Promise<string> {
  return await AsyncStorage.getItem(OTP_STORAGE_KEY) || '';
}

export async function verifyOTP(destination: string, otp: string): Promise<{ success: boolean; message: string }> {
  if (otp.length !== OTP_LENGTH) {
    return { success: false, message: 'Invalid OTP format' };
  }

  const [[, storedOTP], [, storedDest]] = await AsyncStorage.multiGet([OTP_STORAGE_KEY, OTP_DEST_KEY]);

  if (!storedOTP) {
    return { success: false, message: 'No OTP was sent. Please request a new code.' };
  }

  if (otp !== storedOTP) {
    return { success: false, message: 'Invalid OTP. Please try again.' };
  }

  if (destination !== storedDest) {
    return { success: false, message: 'OTP does not match this destination.' };
  }

  await AsyncStorage.multiRemove([OTP_STORAGE_KEY, OTP_DEST_KEY]);
  return { success: true, message: 'OTP verified successfully' };
}
