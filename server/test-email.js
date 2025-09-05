const nodemailer = require('nodemailer');
const dotenv = require('dotenv');
dotenv.config();


const testEmail = async () => {
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const info = await transporter.sendMail({
      from: `"Test" <${process.env.EMAIL_USER}>`,
      to: 'deepakpuri9190@gmail.com',
      subject: 'Test Email',
      text: 'This is a test email',
    });

    console.log('Test email sent successfully');
    console.log('Message ID:', info.messageId);
  } catch (error) {
    console.error('Test email failed:', error);
  }
};

// Run the test
testEmail();