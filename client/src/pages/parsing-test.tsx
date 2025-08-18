import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, CheckCircle2, Target, Building, Wrench, Hash } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";

interface ParsedOrderNumber {
  originalOrderNumber: string;
  subdivision?: {
    id: string;
    name: string;
    code: string;
    asanaProjectId?: string;
  };
  jobType?: {
    id: string;
    code: string;
    name: string;
    defaultDueDateOffset?: number;
  };
  lotNumber?: string;
  confidence: number;
  errors: string[];
}

interface ParsingPattern {
  id: string;
  name: string;
  pattern: string;
  subdivisionGroup: number;
  jobTypeGroup: number;
  lotNumberGroup: number;
  isActive: boolean;
  examples: string[];
}

export default function ParsingTestPage() {
  const [singleOrderNumber, setSingleOrderNumber] = useState("");
  const [batchOrderNumbers, setBatchOrderNumbers] = useState("");
  const [singleResult, setSingleResult] = useState<ParsedOrderNumber | null>(null);
  const [batchResults, setBatchResults] = useState<ParsedOrderNumber[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get parsing patterns
  const { data: patterns = [] } = useQuery({
    queryKey: ["/api/parsing/patterns"],
    queryFn: async () => {
      const response = await fetch("/api/parsing/patterns");
      if (!response.ok) throw new Error("Failed to fetch patterns");
      return response.json();
    },
  });

  // Single order number parsing
  const parseSingleMutation = useMutation({
    mutationFn: async (orderNumber: string) => {
      const response = await fetch("/api/parse-order-number", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber }),
      });
      if (!response.ok) throw new Error("Failed to parse order number");
      return response.json();
    },
    onSuccess: (result) => {
      setSingleResult(result);
      toast({
        title: "Parsing Complete",
        description: `Order number parsed with ${(result.confidence * 100).toFixed(1)}% confidence`,
      });
    },
    onError: (error) => {
      toast({
        title: "Parsing Failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    },
  });

  // Batch order number parsing
  const parseBatchMutation = useMutation({
    mutationFn: async (orderNumbers: string[]) => {
      const response = await fetch("/api/parse-order-numbers/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumbers }),
      });
      if (!response.ok) throw new Error("Failed to parse order numbers");
      return response.json();
    },
    onSuccess: (results) => {
      setBatchResults(results);
      const successCount = results.filter((r: ParsedOrderNumber) => r.confidence >= 0.7).length;
      toast({
        title: "Batch Parsing Complete",
        description: `${successCount}/${results.length} order numbers parsed successfully`,
      });
    },
    onError: (error) => {
      toast({
        title: "Batch Parsing Failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    },
  });

  const handleSingleParse = () => {
    if (!singleOrderNumber.trim()) {
      toast({
        title: "Input Required",
        description: "Please enter an order number to parse",
        variant: "destructive",
      });
      return;
    }
    parseSingleMutation.mutate(singleOrderNumber.trim());
  };

  const handleBatchParse = () => {
    const orderNumbers = batchOrderNumbers
      .split("\n")
      .map(line => line.trim())
      .filter(line => line.length > 0);
    
    if (orderNumbers.length === 0) {
      toast({
        title: "Input Required",
        description: "Please enter order numbers to parse (one per line)",
        variant: "destructive",
      });
      return;
    }
    parseBatchMutation.mutate(orderNumbers);
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return "bg-green-100 text-green-800 border-green-200";
    if (confidence >= 0.6) return "bg-yellow-100 text-yellow-800 border-yellow-200";
    return "bg-red-100 text-red-800 border-red-200";
  };

  const getConfidenceIcon = (confidence: number) => {
    if (confidence >= 0.7) return <CheckCircle2 className="w-4 h-4" />;
    return <AlertCircle className="w-4 h-4" />;
  };

  const renderParsingResult = (result: ParsedOrderNumber) => (
    <Card key={result.originalOrderNumber} className="mb-4">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-mono">{result.originalOrderNumber}</CardTitle>
          <Badge className={`flex items-center gap-1 ${getConfidenceColor(result.confidence)}`}>
            {getConfidenceIcon(result.confidence)}
            {(result.confidence * 100).toFixed(1)}% confidence
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          {/* Subdivision */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 border border-blue-200">
            <Building className="w-5 h-5 text-blue-600 mt-0.5" />
            <div>
              <h4 className="font-medium text-blue-900">Subdivision</h4>
              {result.subdivision ? (
                <>
                  <p className="text-sm text-blue-700 font-mono">{result.subdivision.code}</p>
                  <p className="text-sm text-blue-600">{result.subdivision.name}</p>
                  {result.subdivision.asanaProjectId && (
                    <p className="text-xs text-blue-500">Project: {result.subdivision.asanaProjectId}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-gray-500">Not detected</p>
              )}
            </div>
          </div>

          {/* Job Type */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-purple-50 border border-purple-200">
            <Wrench className="w-5 h-5 text-purple-600 mt-0.5" />
            <div>
              <h4 className="font-medium text-purple-900">Job Type</h4>
              {result.jobType ? (
                <>
                  <p className="text-sm text-purple-700 font-mono">{result.jobType.code}</p>
                  <p className="text-sm text-purple-600">{result.jobType.name}</p>
                  {result.jobType.defaultDueDateOffset && (
                    <p className="text-xs text-purple-500">Due: +{result.jobType.defaultDueDateOffset} days</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-gray-500">Not detected</p>
              )}
            </div>
          </div>

          {/* Lot Number */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-green-50 border border-green-200">
            <Hash className="w-5 h-5 text-green-600 mt-0.5" />
            <div>
              <h4 className="font-medium text-green-900">Lot Number</h4>
              {result.lotNumber ? (
                <p className="text-sm text-green-700 font-mono">{result.lotNumber}</p>
              ) : (
                <p className="text-sm text-gray-500">Not detected</p>
              )}
            </div>
          </div>
        </div>

        {/* Errors */}
        {result.errors.length > 0 && (
          <Alert className="mt-4">
            <AlertCircle className="w-4 h-4" />
            <AlertDescription>
              <div className="space-y-1">
                {result.errors.map((error, index) => (
                  <p key={index} className="text-sm">{error}</p>
                ))}
              </div>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="container mx-auto px-6 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">RFMS Order Number Parser</h1>
        <p className="text-gray-600">
          Test the parsing system to extract subdivision, job type, and lot numbers from RFMS order numbers
        </p>
      </div>

      <Tabs defaultValue="single" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="single">Single Parse</TabsTrigger>
          <TabsTrigger value="batch">Batch Parse</TabsTrigger>
          <TabsTrigger value="patterns">Parsing Patterns</TabsTrigger>
        </TabsList>

        <TabsContent value="single" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Single Order Number Parsing</CardTitle>
              <CardDescription>
                Enter an RFMS order number to see how it gets parsed into components
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-4">
                <Input
                  placeholder="Enter order number (e.g., WBE-FRAM-101)"
                  value={singleOrderNumber}
                  onChange={(e) => setSingleOrderNumber(e.target.value)}
                  className="flex-1 font-mono"
                  onKeyDown={(e) => e.key === "Enter" && handleSingleParse()}
                />
                <Button 
                  onClick={handleSingleParse}
                  disabled={parseSingleMutation.isPending}
                >
                  {parseSingleMutation.isPending ? "Parsing..." : "Parse"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {singleResult && renderParsingResult(singleResult)}
        </TabsContent>

        <TabsContent value="batch" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Batch Order Number Parsing</CardTitle>
              <CardDescription>
                Enter multiple order numbers (one per line) to parse them all at once
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="Enter order numbers, one per line:&#10;WBE-FRAM-101&#10;SSR-PLMB-205A&#10;OKV-ELEC-301"
                value={batchOrderNumbers}
                onChange={(e) => setBatchOrderNumbers(e.target.value)}
                rows={6}
                className="font-mono"
              />
              <Button 
                onClick={handleBatchParse}
                disabled={parseBatchMutation.isPending}
                className="w-full"
              >
                {parseBatchMutation.isPending ? "Parsing..." : "Parse All"}
              </Button>
            </CardContent>
          </Card>

          {batchResults.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-xl font-semibold">Batch Results ({batchResults.length})</h3>
              {batchResults.map(renderParsingResult)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="patterns" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Parsing Patterns</CardTitle>
              <CardDescription>
                View the available parsing patterns used to extract components from order numbers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {patterns.map((pattern: ParsingPattern) => (
                  <div key={pattern.id} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium">{pattern.name}</h4>
                      <Badge variant={pattern.isActive ? "default" : "secondary"}>
                        {pattern.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 font-mono mb-3 bg-gray-50 p-2 rounded">
                      {pattern.pattern}
                    </p>
                    <div className="text-sm">
                      <p><strong>Examples:</strong></p>
                      <ul className="list-disc list-inside space-y-1 mt-1">
                        {pattern.examples.map((example, index) => (
                          <li key={index} className="font-mono text-blue-600">{example}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}