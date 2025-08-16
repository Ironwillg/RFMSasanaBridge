import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Link, Edit, Trash2 } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export function SyncMappings() {
  const { toast } = useToast();
  
  const { data: mappings, isLoading } = useQuery({
    queryKey: ['/api/sync-mappings'],
    queryFn: api.getSyncMappings,
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteSyncMapping,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sync-mappings'] });
      toast({
        title: "Success",
        description: "Sync mapping deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete sync mapping",
        variant: "destructive",
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateSyncMapping(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sync-mappings'] });
      toast({
        title: "Success",
        description: "Sync mapping updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update sync mapping",
        variant: "destructive",
      });
    },
  });

  return (
    <Card className="shadow-sm border border-gray-200">
      <CardHeader className="border-b border-gray-200">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-gray-900">
            Active Sync Mappings
          </CardTitle>
          <Button className="bg-blue-600 hover:bg-blue-700">
            <Plus size={16} className="mr-2" />
            Add Mapping
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {isLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse p-4 border border-gray-200 rounded-lg">
                <div className="h-6 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : mappings && mappings.length > 0 ? (
          <div className="space-y-4">
            {mappings.map((mapping: any) => (
              <div
                key={mapping.id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
              >
                <div className="flex items-center space-x-4">
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Link className="text-blue-600" size={20} />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-900">
                      {mapping.name}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {mapping.rfmsJobType} → {mapping.asanaProjectName}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <Badge
                    variant={mapping.isActive ? "default" : "secondary"}
                    className={mapping.isActive ? "bg-green-100 text-green-800" : ""}
                  >
                    {mapping.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      toggleMutation.mutate({
                        id: mapping.id,
                        isActive: !mapping.isActive,
                      })
                    }
                  >
                    <Edit size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteMutation.mutate(mapping.id)}
                    className="text-gray-400 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <Link className="text-gray-400" size={24} />
            </div>
            <p className="text-gray-500 mb-4">No sync mappings configured</p>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <Plus size={16} className="mr-2" />
              Create Your First Mapping
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
