<?php
namespace App\Services;
use Illuminate\Support\Facades\Http;
class AriaClient {
    public function __construct(private string $baseUrl, private string $apiKey) {}
    public static function fromConfig(): self { return new self(config('services.aria.url'), config('services.aria.key')); }
    private function post(string $path, array $body): array {
        return Http::withToken($this->apiKey)->timeout(90)->post(rtrim($this->baseUrl,'/').$path,$body)->throw()->json();
    }
    public function chat(array $messages, array $opts=[]): array { return $this->post('/v1/chat/completions', array_merge(['model'=>'auto','messages'=>$messages],$opts)); }
    public function embeddings($input): array { return $this->post('/v1/embeddings',['input'=>$input]); }
    public function ragQuery(string $question): array { return $this->post('/v1/rag/query',['question'=>$question]); }
    public function summarize(string $text): array { return $this->post('/v1/documents/summarize',['text'=>$text,'language'=>'roman_urdu']); }
}
