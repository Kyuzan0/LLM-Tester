export namespace main {
	
	export class DashboardStats {
	    total_requests: number;
	    success_rate: number;
	    total_tokens: number;
	    avg_latency: number;
	
	    static createFrom(source: any = {}) {
	        return new DashboardStats(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.total_requests = source["total_requests"];
	        this.success_rate = source["success_rate"];
	        this.total_tokens = source["total_tokens"];
	        this.avg_latency = source["avg_latency"];
	    }
	}
	export class HistoryItem {
	    id: number;
	    timestamp: string;
	    provider: string;
	    model: string;
	    prompt_tokens: number;
	    completion_tokens: number;
	    total_tokens: number;
	    latency_ms: number;
	    status: string;
	    error: string;
	
	    static createFrom(source: any = {}) {
	        return new HistoryItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.timestamp = source["timestamp"];
	        this.provider = source["provider"];
	        this.model = source["model"];
	        this.prompt_tokens = source["prompt_tokens"];
	        this.completion_tokens = source["completion_tokens"];
	        this.total_tokens = source["total_tokens"];
	        this.latency_ms = source["latency_ms"];
	        this.status = source["status"];
	        this.error = source["error"];
	    }
	}
	export class HttpLogItem {
	    id: number;
	    timestamp: string;
	    provider: string;
	    model: string;
	    method: string;
	    url: string;
	    status_code: number;
	    latency_ms: number;
	    request_headers: string;
	    request_body: string;
	    response_body: string;
	
	    static createFrom(source: any = {}) {
	        return new HttpLogItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.timestamp = source["timestamp"];
	        this.provider = source["provider"];
	        this.model = source["model"];
	        this.method = source["method"];
	        this.url = source["url"];
	        this.status_code = source["status_code"];
	        this.latency_ms = source["latency_ms"];
	        this.request_headers = source["request_headers"];
	        this.request_body = source["request_body"];
	        this.response_body = source["response_body"];
	    }
	}
	export class LLMResponse {
	    success: boolean;
	    data: string;
	    error: string;
	    notes?: string[];
	
	    static createFrom(source: any = {}) {
	        return new LLMResponse(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.success = source["success"];
	        this.data = source["data"];
	        this.error = source["error"];
	        this.notes = source["notes"];
	    }
	}
	export class Provider {
	    id: string;
	    name: string;
	    api_url: string;
	    api_key: string;
	    models: string;
	    format: string;
	    headers: string;
	    clear_key?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Provider(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.api_url = source["api_url"];
	        this.api_key = source["api_key"];
	        this.models = source["models"];
	        this.format = source["format"];
	        this.headers = source["headers"];
	        this.clear_key = source["clear_key"];
	    }
	}

}

