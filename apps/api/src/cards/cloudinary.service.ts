import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';

@Injectable()
export class CloudinaryService {
  private getConfig() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      throw new InternalServerErrorException(
        'Cloudinary environment variables are not configured.',
      );
    }

    return { cloudName, apiKey, apiSecret };
  }

  createUploadSignature(cardId: string) {
    const { cloudName, apiKey, apiSecret } = this.getConfig();
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `nfcconnect/business-cards/${cardId}`;

    const signature = cloudinary.utils.api_sign_request(
      { timestamp, folder },
      apiSecret,
    );

    return { cloudName, apiKey, timestamp, folder, signature };
  }

  async deleteImage(publicId: string) {
    const { cloudName, apiKey, apiSecret } = this.getConfig();

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    });

    return cloudinary.uploader.destroy(publicId, {
      invalidate: true,
    });
  }
}
