import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Link, Edit, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

export default function SyncMappings() {
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newMapping, setNewMapping] = useState({
    name: "",
    description: "",
    rfmsJobType: "",
    asanaProjectId: "",
    asanaProjectName: "",
    dueDateOffset: 0,
  });

  const { data: mappings, isLoading } = useQuery({
    queryKey: ['/api/sync-mappings'],
    queryFn: api.getSyncMappings,
  });

  const createMutation = useMutation({
    mutationFn: api.createSyncMapping,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sync-mappings'] });
      setIsCreateDialogOpen(false);
      setNewMapping({
        name: "",
        description: "",
        rfmsJobType: "",
        asanaProjectId: "",
        asanaProjectName: "",
        dueDateOffset: 0,
      });
      toast({
        title: "Success",
        description: "Sync mapping created successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create sync mapping",
        variant: "destructive",
      });
    },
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

  const handleCreateMapping = () => {
    if (!newMapping.name || !newMapping.rfmsJobType || !newMapping.asanaProjectId) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    createMutation.mutate(newMapping);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sync Mappings</h1>
          <p className="text-gray-600 mt-2">
            Configure how RFMS jobs are mapped to Asana tasks and projects.
          </p>
        </div>
        
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <Plus size={16} className="mr-2" />
              Add Mapping
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create Sync Mapping</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="mapping-name">Name *</Label>
                <Input
                  id="mapping-name"
                  placeholder="e.g., Installation Jobs → Installation Tasks"
                  value={newMapping.name}
                  onChange={(e) => setNewMapping({ ...newMapping, name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="mapping-description">Description</Label>
                <Input
                  id="mapping-description"
                  placeholder="Optional description"
                  value={newMapping.description}
                  onChange={(e) => setNewMapping({ ...newMapping, description: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="rfms-job-type">RFMS Job Type *</Label>
                <Input
                  id="rfms-job-type"
                  placeholder="e.g., installation, maintenance"
                  value={newMapping.rfmsJobType}
                  onChange={(e) => setNewMapping({ ...newMapping, rfmsJobType: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="asana-project-id">Asana Project ID *</Label>
                <Input
                  id="asana-project-id"
                  placeholder="e.g., 1234567890"
                  value={newMapping.asanaProjectId}
                  onChange={(e) => setNewMapping({ ...newMapping, asanaProjectId: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="asana-project-name">Asana Project Name *</Label>
                <Input
                  id="asana-project-name"
                  placeholder="e.g., Kitchen Installations"
                  value={newMapping.asanaProjectName}
                  onChange={(e) => setNewMapping({ ...newMapping, asanaProjectName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="due-date-offset">Due Date Offset (days)</Label>
                <Input
                  id="due-date-offset"
                  type="number"
                  placeholder="0"
                  value={newMapping.dueDateOffset}
                  onChange={(e) => setNewMapping({ ...newMapping, dueDateOffset: parseInt(e.target.value) || 0 })}
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateMapping} disabled={createMutation.isPending}>
                  Create Mapping
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Mappings</CardTitle>
        </CardHeader>
        <CardContent>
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
                      {mapping.description && (
                        <p className="text-xs text-gray-400 mt-1">
                          {mapping.description}
                        </p>
                      )}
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
              <p className="text-sm text-gray-400 mb-6">
                Create your first mapping to start syncing RFMS jobs with Asana tasks.
              </p>
              <Button 
                className="bg-blue-600 hover:bg-blue-700"
                onClick={() => setIsCreateDialogOpen(true)}
              >
                <Plus size={16} className="mr-2" />
                Create Your First Mapping
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
