import { youtubeVideoId } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { VideoDescriptions, VideoDescription } from './ports';

/**
 * O texto que o canal escreveu no vídeo, para a importação tirar dele a cifra (BR87). Nada é
 * guardado: a conversão e a conferência ficam no aparelho de quem importa.
 */
export class VideoTexts {
  constructor(private readonly videos: VideoDescriptions) {}

  async read(url: string): Promise<VideoDescription> {
    const videoId = youtubeVideoId(url);
    if (!videoId) throw new ApplicationError('invalid', 'invalid-youtube-link');
    if (!this.videos.available('youtube')) {
      throw new ApplicationError('conflict', 'video-import-unavailable');
    }
    const found = await this.videos.describe(videoId).catch(() => {
      // Cota esgotada, limite de ritmo ou falha do serviço: para quem importa, é tentar depois.
      throw new ApplicationError('unavailable', 'video-service-busy');
    });
    if (!found) throw new ApplicationError('not-found', 'video-not-found');
    return found;
  }
}
